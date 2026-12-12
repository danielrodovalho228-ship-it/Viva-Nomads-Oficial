import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { depsEncaminhamento } from "@/lib/agentes/servidor";
import { dispararEncaminhamentos } from "@/lib/agentes/motor";
import { rodarAvisosDaniel } from "@/lib/agentes/avisos-daniel-servidor";
import { avisarEquipe, type ChamadoResumo } from "@/lib/atendimento/servidor";
import { notify } from "@/lib/notifications";
import { corpoManutencaoAtrasada, paraNotify } from "@/lib/notifications/corpo-e267-residual";
import { enviarPushAdiados } from "@/lib/notifications/push-servidor";
import { verificarCopiaNoturna } from "@/lib/notifications/alertas-operacionais";
import { corteRetencaoPushEnvios } from "@/lib/notifications/diagnostico-push";
import { prioridadeSubida } from "@/lib/atendimento/acolhimento";
import { chamadosEsperandoEquipe } from "@/lib/atendimento/escalonamento";
import { PRAZO_MANUTENCAO_H, type UrgenciaManutencao } from "@/config/atendimento";
import { TEXTO_PRAZO_PASSADO_MORADORA, prazoPassado } from "@/lib/chamados-estadia/prazos";
import { HREF_CHAMADOS } from "@/lib/chamados-estadia/regras";
import { equipeEntraNoChamado } from "@/lib/chamados-estadia/equipe-servidor";

/**
 * Alertas de prazo do atendimento. Chamado a cada 15 min pelo PRÓPRIO banco
 * (pg_cron + pg_net, 0073) e 1×/dia pelo cron da Vercel (reserva). Exige
 * `Authorization: Bearer <CRON_SECRET>`; sem o segredo, não roda.
 *  • P1/P2 sem 1ª resposta em risco/estourado → e-mail + push aos admins (1×/h);
 *  • manutenção vencida sem resposta do proprietário → avisa o proprietário de
 *    novo e registra o atraso no chamado (1× por ordem); E1470 F3: a equipa entra no chamado.
 */
export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return NextResponse.json({ error: "CRON_SECRET não configurado." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Serviço indisponível." }, { status: 503 });

  // E1260 (D4, 0380): o pedido de encerramento aberto ou em condução sem movimento há 90 dias é arquivado (com o evento;
  // sem aviso às partes — o contrato continua ativo e pode pedir-se de novo). Só arquiva o que já passou dos 90 dias.
  await admin.rpc("arquivar_pedidos_encerramento_parados", { p_agora: new Date().toISOString() }).then(
    () => null,
    () => null
  );

  // Avaliações (0089): publica às cegas as que venceram os 14 dias sem a outra parte.
  await admin.rpc("publicar_avaliacoes").then(
    () => null,
    () => null
  );

  // Encaminhamento entre agentes (0087): P0/P1 que ninguém disparou ainda (Central fechada).
  await dispararEncaminhamentos(depsEncaminhamento(admin)).catch(() => null);

  // Avisos do Moacir ao Daniel por e-mail (0094): a cada 15 min, junto com este cron.
  await rodarAvisosDaniel(admin, segredo).catch(() => null);

  await admin.rpc("atendimento_varrer_prazos");
  const umaHora = new Date(Date.now() - 3600_000).toISOString();
  const { data: alertas } = await admin
    .from("chamados")
    .select("id, numero_publico, assunto, prioridade, usuario_id, sla_estado, alerta_enviado_em")
    .eq("simulacao", false)
    .is("primeira_resposta_em", null)
    .not("status", "in", "(resolvido,encerrado)")
    .in("prioridade", ["p1", "p2"])
    .in("sla_estado", ["em_risco", "estourado"])
    .or(`alerta_enviado_em.is.null,alerta_enviado_em.lt.${umaHora}`)
    .limit(50);
  for (const c of alertas ?? []) {
    await avisarEquipe(c as ChamadoResumo, c.sla_estado === "estourado" ? "prazo da 1ª resposta ESTOUROU" : "prazo da 1ª resposta em risco");
    await admin.from("chamados").update({ alerta_enviado_em: new Date().toISOString() }).eq("id", c.id);
  }

  // Escalonamento (chamado esperando a EQUIPE, sem resposta humana): 2 h → push e
  // e-mail ao Daniel; 6 h → de novo, e fica em vermelho na Central e no Moacir. 1× por nível.
  let escalados = 0;
  for (const c of await chamadosEsperandoEquipe(admin)) {
    for (const nivel of [2, 6] as const) {
      if (c.nivel < nivel) continue;
      const acao = `escalado_${nivel}h`;
      const { data: ja, error: erroJa } = await admin.from("chamado_eventos").select("id").eq("chamado_id", c.id).eq("acao", acao).limit(1);
      // Achado 126: sem conferir se já avisou, não avisa (senão o aviso saía a cada 15 min e a prioridade subia de novo).
      if (erroJa || (ja && ja.length)) continue;
      await avisarEquipe(c as unknown as ChamadoResumo, nivel === 6 ? `${c.horas} h SEM RESPOSTA da equipe (vermelho na Central)` : `${c.horas} h sem resposta da equipe`);
      await admin.from("chamado_eventos").insert({ chamado_id: c.id, ator_tipo: "sistema", acao, detalhe: `${c.horas} h sem resposta humana` });
      escalados++;
      // 2º aviso: a prioridade sobe um degrau (a ação "escalado_6h" acima garante 1× só).
      if (nivel === 6) {
        const nova = prioridadeSubida(c.prioridade);
        if (nova !== c.prioridade) {
          await admin.from("chamados").update({ prioridade: nova }).eq("id", c.id);
          await admin.from("chamado_eventos").insert({ chamado_id: c.id, ator_tipo: "sistema", acao: "prioridade_subiu", de: c.prioridade, para: nova });
        }
      }
    }
  }

  // Manutenção vencida (prazo do proprietário) — uma vez por ordem.
  let atrasadas = 0;
  const { data: ordens } = await admin
    .from("chamados")
    .select("id, service_order_id, service_orders(id, owner_id, tenant_id, contrato_id, property_id, priority, category, opened_at, first_response_at, status, properties(title, address, city))")
    .eq("simulacao", false)
    .eq("tipo", "manutencao")
    .not("service_order_id", "is", null)
    .not("status", "in", "(resolvido,encerrado)")
    .limit(200);
  for (const ch of ordens ?? []) {
    const so = ch.service_orders as unknown as { id: string; owner_id: string; tenant_id?: string | null; contrato_id?: string | null; property_id?: string | null; priority: UrgenciaManutencao; category?: string | null; opened_at: string; first_response_at: string | null; status: string; properties?: { title?: string | null; address?: string | null; city?: string | null } | null } | null;
    // E1470 F2: a regra única do prazo passado (sem resposta, chamado nem resolvido nem encerrado).
    if (!so || !prazoPassado({ priority: so.priority, openedAt: so.opened_at, status: so.status, firstResponseAt: so.first_response_at }, new Date())) continue;
    const linkChamado = so.contrato_id ? HREF_CHAMADOS(so.contrato_id) : "/dashboard/solicitacoes";
    const { data: ja, error: erroJa } = await admin.from("chamado_eventos").select("id").eq("chamado_id", ch.id).eq("acao", "manutencao_atrasada").limit(1);
    // Achado 126: idem — sem conferir, o dono receberia o mesmo aviso de manutenção atrasada a cada rodada.
    if (erroJa || (ja && ja.length)) continue;
    atrasadas++;
    await admin.from("chamado_eventos").insert({ chamado_id: ch.id, ator_tipo: "sistema", acao: "manutencao_atrasada", para: so.priority });
    // E1470 F3: com o prazo passado, a equipa entra no chamado (fala com os dois lados; a Central vê o mesmo chamado).
    await equipeEntraNoChamado(admin, {
      serviceOrderId: so.id,
      ator: { tipo: "sistema" },
      acao: "equipe_entrou_prazo",
      detalhe: "Prazo da primeira resposta passou: a equipe entra no chamado da estadia",
      motivoEquipe: "chamado da estadia com o prazo da primeira resposta passado",
    }).catch(() => null);
    const { data: dono } = await admin.from("profiles").select("email, full_name").eq("id", so.owner_id).maybeSingle();
    if (dono) {
      // 44-SITE (item 2): o push diz qual imóvel (o prazo já venceu: sem "responda até").
      await notify({
        event: "manutencao_atrasada",
        email: (dono.email as string | null) ?? undefined,
        name: (dono.full_name as string) ?? undefined,
        userId: so.owner_id,
        pushUrl: linkChamado,
        decisao: { imovel: so.properties?.title ?? null, destinatarioEhParte: true },
        // E267: o e-mail nomeia o imóvel, a manutenção (categoria e abertura) e o prazo que venceu.
        ...paraNotify(
          corpoManutencaoAtrasada({
            imovel: so.properties ? { id: so.property_id, titulo: so.properties.title, bairro: so.properties.address, cidade: so.properties.city } : null,
            categoria: so.category,
            abertaEm: so.opened_at,
            prazoHoras: PRAZO_MANUTENCAO_H[so.priority] ?? 24,
          })
        ),
      }).catch(() => null);
    }
    // E1470 F2: a moradora também fica a saber que o prazo passou e que pode pedir ajuda à Viva (sino, push e e-mail).
    const { data: mora } = so.tenant_id ? await admin.from("profiles").select("email, full_name").eq("id", so.tenant_id).maybeSingle() : { data: null };
    if (mora && so.tenant_id) {
      await notify({
        event: "manutencao_prazo",
        email: (mora.email as string | null) ?? undefined,
        name: (mora.full_name as string) ?? undefined,
        userId: so.tenant_id,
        pushUrl: linkChamado,
        refId: so.id,
        body: (n) => `Olá${n ? " " + n : ""}, ${TEXTO_PRAZO_PASSADO_MORADORA}`,
        ctaLabel: "Ver o chamado",
      }).catch(() => null);
    }
  }
  // Prompt 44: este cron roda às 7h de Brasília — sai o push que esperou o silêncio (22h–7h).
  const pushAdiados = await enviarPushAdiados(admin).catch(() => ({ enviados: 0, pendentes: 0 }));
  // Prompt 44 (item 3): a cópia noturna da madrugada falhou? Alerta a equipe uma vez por execução.
  const alertaCopia = await verificarCopiaNoturna(admin).catch(() => 0);
  // Prompt 44 (item 6): o registro dos envios de push só serve ao cartão do admin (7 dias); some depois de 30.
  await Promise.resolve(admin.from("push_envios").delete().lt("criado_em", corteRetencaoPushEnvios(new Date()))).catch(() => null);
  return NextResponse.json({ ok: true, alertas: alertas?.length ?? 0, escalados, manutencaoAtrasada: atrasadas, pushAdiados, alertaCopia });
}
