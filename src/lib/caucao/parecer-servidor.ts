import "server-only";
import { CAUCAO_PRAZOS_ATIVA } from "@/lib/flags";
import { fimDoPrazoDeResposta, naJanelaDoLembrete, prazoDeRespostaTerminou } from "./devolucao-maquina";
import { algumCanalEntregou, enviar, partesDoContrato, retratoDoSino, sinoMudou } from "./devolucao-servidor";
import { diaDoCorte, valorDaCaucaoRecebida } from "./devolucao-nos-prazos";
import { contratoDoRegimeAntigo, prazosDaSaida } from "./prazos";
import { AVISOS_DA_RESPOSTA_AO_MORADOR, avisarSaidaAoDono, marcaDaConferenciaDeEntrada } from "./prazos-servidor";
import { resolverAvisosDaReferencia } from "@/lib/notifications/avisos-servidor";
import type { NotificationEvent } from "@/lib/notifications/eventos-email";
import type { PapelAviso } from "@/lib/notifications/avisos";
import { itensQueContam, textoDescontosValendo, textoLembreteResposta } from "./resposta";
import { textoDescontosPedidos, textoLembreteParecer } from "./parecer";
import { URL_DO_MORADOR, urlDoDono } from "./devolucao-maquina";

/*
  E1261 PR 1 — os avisos do parecer que correm fora da rotina diária (ESPEC-E1261 v11, secções 3.1, 4.2 e 10.4;
  PRONTIDAO-E1261-PR1-v4, secção 2.8). A chave vive DENTRO das funções (a rota de hora a hora não pode ler chaves).
   - aviso 5, "Descontos pedidos na caução", ao morador: a hora (aviso_parecer_em) grava-se só com PROVA de envio — um canal
     que entregou, ou o aviso gravado no sino —, como o aviso do registro do E1248; os 5 dias da resposta contam dela.
     Sem prova, fica vazia, e a rotina de hora a hora repete (R18);
   - aviso 2, o lembrete do parecer, crítico, nas últimas 24 horas antes do fim do dia 7 (dia de Brasília), uma vez só
     (lembrete_parecer_em), no regime dos itens e sem parecer (R10);
   - lote 29, ponto 3: o lembrete e o aviso 1 gravam a hora SÓ com prova de envio, e esta rotina tenta de novo — o aviso 1
     até ter prova (enquanto o prazo do parecer corre), o lembrete só dentro das últimas 24 horas. O prazo do parecer não
     muda (conta da saída, E637).
*/
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- o cliente de serviço e o banco falso das travas
type Admin = { from: (t: string) => any; auth?: { admin?: { getUserById?: (id: string) => Promise<{ data: { user: { email?: string | null } | null } }> } } };
const H = 3_600_000;
const diaBRT = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
const chaveLigada = () => CAUCAO_PRAZOS_ATIVA && !!diaDoCorte();

/** O fim do dia 7 (o primeiro instante do dia seguinte, em Brasília): o prazo do parecer conta pelo dia de calendário. */
export function fimDoPrazoDoParecer(saida: string): Date {
  return new Date(Date.parse(`${prazosDaSaida(saida).parecerAte}T00:00:00-03:00`) + 24 * H);
}

/** Aviso 5, com prova de envio; grava aviso_parecer_em onde está vazia. Devolve se ficou gravada. */
export async function enviarAvisoDosDescontos(admin: Admin, contratoId: string, agora: Date): Promise<boolean> {
  if (!chaveLigada()) return false;
  const partes = await partesDoContrato(admin, contratoId);
  if (!partes?.morador) return false;
  // E1261 PR 2 (PRONTIDAO-E1261-PR2-v7, 2-A): o item retirado sai da conta do aviso 5 (n e {pleiteado}); com todos
  // retirados, não há o que responder, e o aviso não sai.
  const { data: itens, error } = await admin.from("caucao_desconto_itens").select("valor, status").eq("contrato_id", contratoId);
  const lista = itensQueContam((itens ?? []) as { valor: number; status: string }[]);
  if (error || !lista.length) return false;
  const pleiteado = Math.round(lista.reduce((s, i) => s + Number(i.valor), 0) * 100) / 100;
  const chave = { usuarioId: partes.morador, evento: "caucao_descontos_pedidos" as const, refId: contratoId };
  const antes = await retratoDoSino(admin, chave);
  const r = await enviar(admin, {
    evento: "caucao_descontos_pedidos",
    userId: partes.morador,
    papel: "morador",
    contratoId,
    url: URL_DO_MORADOR,
    texto: textoDescontosPedidos({ n: lista.length, pleiteado, contestarAte: fimDoPrazoDeResposta(agora) }),
    cta: "Ver os descontos",
  });
  if (!(algumCanalEntregou(r) || sinoMudou(antes, await retratoDoSino(admin, chave)))) return false;
  const { data: mudou } = await admin.from("caucao_prazos").update({ aviso_parecer_em: agora.toISOString() }).eq("contrato_id", contratoId).not("parecer_em", "is", null).is("aviso_parecer_em", null).select("contrato_id");
  return !!mudou?.length;
}

/** O passo do parecer na rotina de hora a hora: o lembrete ao dono e o aviso 5 que falhou. */
export async function passoDoParecer(admin: Admin, agora: Date): Promise<{ lembretesDoParecer: number; avisosDosDescontos: number; avisosDaSaida: number; lembretesDaResposta: number; finsDaJanela: number }> {
  const r = { lembretesDoParecer: 0, avisosDosDescontos: 0, avisosDaSaida: 0, lembretesDaResposta: 0, finsDaJanela: 0 };
  if (!chaveLigada()) return r;
  // 1. O lembrete (aviso 2): sem parecer, nas últimas 24 horas antes do fim do dia 7, no regime dos itens, uma vez só.
  const { data: semParecer } = await admin.from("caucao_prazos").select("contrato_id, saida_em").is("parecer_em", null).is("devolvida_em", null).is("lembrete_parecer_em", null);
  for (const l of (semParecer ?? []) as { contrato_id: string; saida_em: string }[]) {
    const fim = fimDoPrazoDoParecer(l.saida_em).getTime();
    if (agora.getTime() < fim - 24 * H || agora.getTime() >= fim) continue;
    const { data: entrada } = await admin.from("conferencias").select("aviso_foto_em").eq("contrato_id", l.contrato_id).eq("tipo", "entrada").maybeSingle();
    if (!(entrada as { aviso_foto_em?: string | null } | null)?.aviso_foto_em) continue;
    // A corrida: relê a linha logo antes de enviar — outra rotina pode tê-lo enviado e marcado entretanto.
    const { data: relida } = await admin.from("caucao_prazos").select("parecer_em, lembrete_parecer_em").eq("contrato_id", l.contrato_id).maybeSingle();
    const agoraL = relida as { parecer_em: string | null; lembrete_parecer_em: string | null } | null;
    if (!agoraL || agoraL.parecer_em || agoraL.lembrete_parecer_em) continue;
    const partes = await partesDoContrato(admin, l.contrato_id);
    if (!partes?.dono) continue;
    const { data: pg } = await admin.from("pagamentos_bloco").select("valor").eq("contrato_id", l.contrato_id).eq("tipo", "caucao").eq("confirmado_pelo_inquilino", true).is("anulado_em", null);
    const caucao = Math.round(((pg ?? []) as { valor: number }[]).reduce((s, p) => s + Number(p.valor), 0) * 100) / 100;
    const chave = { usuarioId: partes.dono, evento: "caucao_parecer_lembrete" as const, refId: l.contrato_id };
    const antes = await retratoDoSino(admin, chave);
    const res = await enviar(admin, {
      evento: "caucao_parecer_lembrete",
      userId: partes.dono,
      papel: "dono",
      contratoId: l.contrato_id,
      url: urlDoDono(l.contrato_id),
      texto: textoLembreteParecer({ parecerAte: prazosDaSaida(l.saida_em).parecerAte, caucao }),
      cta: "Dar o parecer",
    }).catch(() => null);
    // Lote 29, ponto 3: a hora só com prova; sem ela, fica vazia e a hora seguinte tenta (ainda dentro das 24 horas).
    if (!(algumCanalEntregou(res) || sinoMudou(antes, await retratoDoSino(admin, chave)))) continue;
    const { data: marcou } = await admin.from("caucao_prazos").update({ lembrete_parecer_em: agora.toISOString() }).eq("contrato_id", l.contrato_id).is("parecer_em", null).is("lembrete_parecer_em", null).select("contrato_id");
    if (marcou?.length) r.lembretesDoParecer++;
  }
  // 1b. O aviso 1 que ficou sem prova (lote 29, ponto 3): no regime dos itens, sem parecer, enquanto o prazo corre (o dia 7
  // de Brasília inclusive), a saída depois do corte. A mesma função da rotina diária, que só grava a hora com prova.
  const corte = diaDoCorte();
  const hoje = diaBRT(agora);
  const { data: semAviso1 } = await admin.from("caucao_prazos").select("contrato_id, saida_em").is("parecer_em", null).is("devolvida_em", null).is("aviso_saida_em", null);
  for (const l of (semAviso1 ?? []) as { contrato_id: string; saida_em: string }[]) {
    if (!corte || l.saida_em <= corte) continue;
    const { parecerAte } = prazosDaSaida(l.saida_em);
    if (hoje > parecerAte) continue;
    if (contratoDoRegimeAntigo(await marcaDaConferenciaDeEntrada(admin as never, l.contrato_id))) continue;
    try {
      if (await avisarSaidaAoDono(admin as never, { contratoId: l.contrato_id, parecerAte, agora })) r.avisosDaSaida++;
    } catch (e) {
      console.error("[caucao-parecer] o aviso da saída falhou outra vez:", l.contrato_id, e instanceof Error ? e.message : e);
    }
  }
  // 2. O aviso 5 que não saiu (R18): o parecer com desconto, sem a hora do aviso.
  const { data: semAviso } = await admin.from("caucao_prazos").select("contrato_id").not("parecer_em", "is", null).is("aviso_parecer_em", null).is("devolvida_em", null);
  for (const l of (semAviso ?? []) as { contrato_id: string }[]) {
    try {
      if (await enviarAvisoDosDescontos(admin, l.contrato_id, agora)) r.avisosDosDescontos++;
    } catch (e) {
      console.error("[caucao-parecer] o aviso dos descontos falhou outra vez:", l.contrato_id, e instanceof Error ? e.message : e);
    }
  }
  // 3 e 4. E1261 PR 2: o lembrete ao morador (aviso 6) e o fim da janela sem envio (aviso 8).
  try {
    const passo = await passoDaResposta(admin, agora);
    r.lembretesDaResposta = passo.lembretes;
    r.finsDaJanela = passo.fins;
  } catch (e) {
    console.error("[caucao-resposta] o passo da resposta falhou:", e instanceof Error ? e.message : e);
  }
  return r;
}

/**
 * Um aviso com prova por pessoa (lotes 27 e 29): quem já tem o aviso deste evento e deste contrato pendente no sino já foi
 * avisado (pula); os outros recebem, e contam com um canal que entregou ou com o aviso gravado no sino. Devolve se todos têm.
 */
async function avisarComProva(admin: Admin, p: { evento: NotificationEvent; contratoId: string; texto: string; cta: string; para: { uid: string | null; papel: PapelAviso; url: string }[] }): Promise<boolean> {
  let todos = true;
  for (const d of p.para) {
    if (!d.uid) continue;
    const chave = { usuarioId: d.uid, evento: p.evento, refId: p.contratoId };
    const antes = await retratoDoSino(admin, chave);
    if (antes?.size) continue;
    const res = await enviar(admin, { evento: p.evento, userId: d.uid, papel: d.papel, contratoId: p.contratoId, url: d.url, texto: p.texto, cta: p.cta }).catch(() => null);
    if (!(algumCanalEntregou(res) || sinoMudou(antes, await retratoDoSino(admin, chave)))) todos = false;
  }
  return todos;
}

/**
 * E1261 PR 2 (PRONTIDAO-E1261-PR2-v6, 3.2 e 3.8; lote 20): os dois avisos da resposta que correm de hora a hora, no regime dos
 * itens (só há itens nele), cada um uma vez só, com a hora gravada só com prova:
 *  - o lembrete ao morador (aviso 6, crítico): nas últimas 24 horas da janela, sem o envio, com itens que contam;
 *  - o fim da janela sem envio (aviso 8, aos dois): passadas as 5 × 24 horas, com itens que contam. Com o envio feito, sai só
 *    o aviso 7 (na ação). O aviso 5 e o lembrete do morador saem de tudo.
 */
async function passoDaResposta(admin: Admin, agora: Date): Promise<{ lembretes: number; fins: number }> {
  const out = { lembretes: 0, fins: 0 };
  const { data: abertas } = await admin
    .from("caucao_prazos")
    .select("contrato_id, saida_em, aviso_parecer_em, lembrete_resposta_em, aviso_fim_janela_em")
    .not("parecer_em", "is", null)
    .not("aviso_parecer_em", "is", null)
    .is("respostas_em", null)
    .is("devolvida_em", null);
  for (const l of (abertas ?? []) as { contrato_id: string; saida_em: string; aviso_parecer_em: string; lembrete_resposta_em: string | null; aviso_fim_janela_em: string | null }[]) {
    const lembrar = !l.lembrete_resposta_em && naJanelaDoLembrete(l.aviso_parecer_em, agora);
    const fechar = !l.aviso_fim_janela_em && prazoDeRespostaTerminou(l.aviso_parecer_em, agora);
    if (!lembrar && !fechar) continue;
    const { data: itens } = await admin.from("caucao_desconto_itens").select("valor, status").eq("contrato_id", l.contrato_id);
    const contam = itensQueContam((itens ?? []) as { valor: number; status: string }[]);
    if (!contam.length) continue;
    const partes = await partesDoContrato(admin, l.contrato_id);
    if (!partes) continue;
    const fim = fimDoPrazoDeResposta(l.aviso_parecer_em);
    if (lembrar) {
      const ok = await avisarComProva(admin, { evento: "caucao_resposta_lembrete", contratoId: l.contrato_id, texto: textoLembreteResposta({ contestarAte: fim }), cta: "Ver os descontos", para: [{ uid: partes.morador, papel: "morador", url: URL_DO_MORADOR }] });
      if (ok) {
        const { data: marcou } = await admin.from("caucao_prazos").update({ lembrete_resposta_em: agora.toISOString() }).eq("contrato_id", l.contrato_id).is("respostas_em", null).is("lembrete_resposta_em", null).select("contrato_id");
        if (marcou?.length) out.lembretes++;
      }
    }
    if (fechar) {
      const caucao = (await valorDaCaucaoRecebida(admin, l.contrato_id)) ?? 0;
      const devolver = Math.max(0, Math.round((caucao - contam.reduce((s, i) => s + Number(i.valor), 0)) * 100) / 100);
      const texto = textoDescontosValendo({ devolver, devolverAte: prazosDaSaida(l.saida_em).devolucaoAte });
      await resolverAvisosDaReferencia(admin, { eventos: [...AVISOS_DA_RESPOSTA_AO_MORADOR], refId: l.contrato_id });
      const ok = await avisarComProva(admin, {
        evento: "caucao_descontos_valendo",
        contratoId: l.contrato_id,
        texto,
        cta: "Ver a caução",
        para: [
          { uid: partes.dono, papel: "dono", url: urlDoDono(l.contrato_id) },
          { uid: partes.morador, papel: "morador", url: URL_DO_MORADOR },
        ],
      });
      if (ok) {
        const { data: marcou } = await admin.from("caucao_prazos").update({ aviso_fim_janela_em: agora.toISOString() }).eq("contrato_id", l.contrato_id).is("respostas_em", null).is("aviso_fim_janela_em", null).select("contrato_id");
        if (marcou?.length) out.fins++;
      }
    }
  }
  return out;
}
