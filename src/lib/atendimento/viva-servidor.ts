import Anthropic from "@anthropic-ai/sdk";
import { statusPorImovel } from "@/lib/documento/vigente";
import { linhaQuemRespondeuHtml } from "@/lib/atendimento/quem-respondeu";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumirLimite, DIA, situacaoLimite } from "@/lib/limites";
import { integracoesSimuladas } from "@/lib/integracoes";
import { agoraBRTexto } from "@/lib/atendimento/data-br";
import { notify } from "@/lib/notifications";
import { corpoLembreteInteressado, paraNotify } from "@/lib/notifications/corpo-e267-residual";
import { ASSUNTOS } from "@/lib/notifications/assuntos";
import { textoEmail } from "@/lib/notifications/texto-seguro";
import { SITE_URL } from "@/lib/site";
import { createHash } from "node:crypto";
import { enviarCodigoPorEmail } from "@/lib/auth/codigo-por-email";
import { TAMANHO_CODIGO, TEXTO_VALIDADE_CODIGO, avaliarEnvioCodigo } from "@/lib/seguranca/codigo-acesso";
import { calcularPrazos, frasePrazo, prazoPrometido, type Prioridade, type UrgenciaManutencao } from "@/config/atendimento";
import { prontidaoDosImoveis } from "@/lib/anuncio/prontidao-servidor";
import { atenderViva, maisUrgente, type ChamarModelo, type Ferramentas, type ResultadoViva } from "@/lib/atendimento/viva-motor";
import { contextoChamado, type FerramentaDef } from "@/lib/atendimento/viva-prompt";
import { aceitaEsforco, aceitaReserva, cotacaoDolar, custoUsd, modeloViva } from "@/lib/atendimento/viva-custo";
import { primeiroNome, RESPOSTA_PESSOA, ROTULO_APROVACAO } from "@/lib/atendimento/viva-regras";
import { podeDevolverParaViva, rotuloFerramenta, sugerirRespostaMotor, transcricaoParaRascunho, type Sugestao } from "@/lib/atendimento/copiloto";
import { motivoParaAprovacao, notaSugestao, statusAposRespostaDaViva, textoAcolhimento } from "@/lib/atendimento/acolhimento";
import { lerResumo, notaResumo, resumoPorRegra, sugestaoPorRegra, SYSTEM_RESUMO, type ResumoChamado } from "@/lib/atendimento/resumo";
import { htmlAvisoEquipe, pedePessoaNoTexto, prioridadeAcima, relataErroTecnico, RODAPE_AUTOMATICO, textoOrdemErro, urlDoErro } from "@/lib/atendimento/autonomo";
import { JANELA_AVISO_EQUIPE_S } from "@/lib/atendimento/dono";
import { categoria as categoriaDef } from "@/lib/atendimento/classificar";
import { COLUNAS_VIGENCIA, contratoPermiteManutencao } from "@/lib/manutencao-solicitacoes";
import {
  avisarEquipe,
  avisarProprietarioManutencao,
  avisarUsuario,
  criarOrdemManutencao,
  linkPessoa,
  type ChamadoResumo,
} from "@/lib/atendimento/servidor";

/**
 * Assistente Viva — lado do SERVIDOR (nunca importar no cliente).
 *
 * Liga só com ATENDIMENTO_IA_ATIVO=on E ANTHROPIC_API_KEY. Sem isso, nada muda:
 * o chamado vai para a fila humana (PR 1). Roda DEPOIS da resposta (`after`),
 * então abrir ou responder um chamado nunca espera a IA.
 *
 * Toda ferramenta é filtrada pelo dono do chamado (usuario_id): a IA não tem
 * como ler nem mexer em dado de outra pessoa. Ações que ela não pode fazer
 * (estorno, plano, caução, documento, banir…) simplesmente não existem aqui.
 */

export function vivaAtiva(): boolean {
  return process.env.ATENDIMENTO_IA_ATIVO === "on" && !!process.env.ANTHROPIC_API_KEY && !integracoesSimuladas();
}

/** Limite de custo: atendimentos da Viva por dia (ATENDIMENTO_IA_LIMITE_DIA, padrão 300). */
function limiteDia(): number {
  const n = Number(process.env.ATENDIMENTO_IA_LIMITE_DIA);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 300;
}

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

interface ChamadoViva extends ChamadoResumo {
  status: string;
  categoria: string;
  canal: string;
  contexto_tipo: string | null;
  contexto_id: string | null;
  service_order_id: string | null;
  responsavel_tipo: string;
  primeira_resposta_em: string | null;
}

const CAMPOS = "id, numero_publico, assunto, prioridade, status, categoria, canal, usuario_id, visitante_email, visitante_nome, contexto_tipo, contexto_id, service_order_id, responsavel_tipo, primeira_resposta_em";

// ── Modelo ──────────────────────────────────────────────────────────────────
/** Chamada ao modelo. `modelo` padrão: ATENDIMENTO_IA_MODELO (ou o atual). */
export function chamarClaude(modelo: string = modeloViva()): ChamarModelo {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 60_000, maxRetries: 1 });
  return async ({ system, tools, messages }) => {
    const res = await client.beta.messages.create({
      model: modelo,
      max_tokens: 4096,
      // Conversa curta de atendimento: esforço baixo basta e sai mais barato.
      ...(aceitaEsforco(modelo) ? { output_config: { effort: "low" as const } } : {}),
      // Se o modelo recusar por segurança, a API tenta de novo no modelo reserva.
      ...(aceitaReserva(modelo) ? { betas: ["server-side-fallback-2026-06-01"], fallbacks: [{ model: "claude-opus-4-8" }] } : {}),
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      tools: tools.map((t: FerramentaDef) => ({ name: t.name, description: t.description, input_schema: t.input_schema })),
      messages: messages as Anthropic.Beta.Messages.BetaMessageParam[],
    });
    return res as unknown as Awaited<ReturnType<ChamarModelo>>;
  };
}

// ── Ferramentas reais (filtradas pelo dono do chamado) ─────────────────────
const SEM_CONTA = { conteudo: "Visitante sem conta: não há dados para consultar. Oriente a pessoa a entrar na conta." };
const json = (v: unknown) => JSON.stringify(v).slice(0, 5000);
const data = (s: string | null | undefined) => (s ? new Date(s).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : null);

/**
 * Travas das ações da Viva (decisão do Daniel, out/2026): envio de e-mail SÓ
 * para o e-mail JÁ CADASTRADO da conta LOGADA que abriu o chamado — nunca para
 * e-mail ou telefone dito na conversa (as ferramentas nem recebem endereço) e
 * nunca para visitante sem login. Limite por CONTA a cada 24h; lembrete ao dono
 * 1× a cada 24h por ordem de serviço. Toda ação vira evento no chamado.
 */
export const LIMITE_ACOES_VIVA = { reenvio: 3, senha: 3, lembrete: 1 } as const;

async function emailDaConta(admin: Admin, c: ChamadoViva): Promise<{ email: string | null; userId: string | null }> {
  if (!c.usuario_id) return { email: null, userId: null };
  const { data: p } = await admin.from("profiles").select("email").eq("id", c.usuario_id).maybeSingle();
  return { email: (p?.email as string) ?? null, userId: c.usuario_id };
}

const SEM_LOGIN_EMAIL =
  "Por segurança, só envio para o e-mail de uma conta conectada. Sem conseguir entrar: na tela Entrar, use \"Esqueci minha senha\" (ou o reenvio da confirmação). Para trocar o e-mail da conta, abro um chamado para a equipe.";

async function registrarAcaoViva(admin: Admin, c: ChamadoViva, acao: string, detalhe: string) {
  await admin.from("chamado_eventos").insert({ chamado_id: c.id, ator_tipo: "ia", acao, detalhe: detalhe.slice(0, 300) });
}

export function ferramentasReais(admin: Admin, c: ChamadoViva, agora: Date): Ferramentas {
  const uid = c.usuario_id;
  return {
    ver_meus_pedidos: async () => {
      if (!uid) return SEM_CONTA;
      const { data: ps } = await admin
        .from("pedidos_moradia")
        .select("cidade, uf, status, data_inicio, prazo_meses, expira_em")
        .eq("inquilino_id", uid)
        .order("criado_em", { ascending: false })
        .limit(10);
      return { conteudo: ps?.length ? json(ps.map((p) => ({ ...p, data_inicio: data(p.data_inicio as string), expira_em: data(p.expira_em as string) }))) : "Nenhum Pedido de Moradia." };
    },
    ver_meus_contratos: async () => {
      if (!uid) return SEM_CONTA;
      const campos = "id, status, created_at, encerrado_em, aluguel_mensal, prazo_total_dias, properties!inner(title, owner_id), contrato_blocos(numero_bloco, inicio, fim, status)";
      const [comoInquilino, comoDono] = await Promise.all([
        admin.from("contratos").select(campos).eq("tenant_id", uid).order("created_at", { ascending: false }).limit(10),
        admin.from("contratos").select(campos).eq("properties.owner_id", uid).order("created_at", { ascending: false }).limit(10),
      ]);
      const lista = [
        ...(comoInquilino.data ?? []).map((x) => ({ papel: "inquilino", ...x })),
        ...(comoDono.data ?? []).map((x) => ({ papel: "proprietário", ...x })),
      ].map((x) => {
        const prop = x.properties as unknown as { title?: string } | null;
        return {
          id: x.id,
          papel: x.papel,
          imovel: prop?.title ?? null,
          status: x.status,
          criado_em: data(x.created_at as string),
          encerrado_em: data(x.encerrado_em as string),
          aluguel_mensal: x.aluguel_mensal,
          prazo_total_dias: x.prazo_total_dias,
          blocos: x.contrato_blocos,
        };
      });
      return { conteudo: lista.length ? json(lista) : "Nenhum contrato." };
    },
    ver_status_caucao: async (input) => {
      if (!uid) return SEM_CONTA;
      let q = admin.from("contratos").select("id, tenant_id, properties!inner(owner_id, title)").order("created_at", { ascending: false }).limit(20);
      if (typeof input.contrato_id === "string" && input.contrato_id) q = q.eq("id", input.contrato_id);
      const { data: cts } = await q;
      const meu = (cts ?? []).find((x) => x.tenant_id === uid || (x.properties as unknown as { owner_id?: string })?.owner_id === uid);
      if (!meu) return { conteudo: "Nenhum contrato desta pessoa encontrado." };
      const { data: blocos } = await admin
        .from("contrato_blocos")
        .select("numero_bloco, inicio, fim, caucao, caucao_forma, caucao_status, status")
        .eq("contrato_id", meu.id)
        .order("numero_bloco");
      return { conteudo: json({ contrato_id: meu.id, imovel: (meu.properties as unknown as { title?: string })?.title, blocos: blocos ?? [] }) };
    },
    ver_status_documento: async () => {
      if (!uid) return SEM_CONTA;
      const { data: qs } = await admin
        .from("qualification_checklists")
        .select("property_id, document_status, document_review_reason, document_reviewed_at, document_uploaded_at, properties(title)")
        .eq("owner_id", uid)
        .order("created_at", { ascending: false })
        .limit(10);
      // E-DOC-VIGENTE (Relay 47): o envio novo não rebaixa o aprovado — a Viva diz qual documento vale.
      const vigentePor = statusPorImovel((qs ?? []) as { property_id: string | null; document_status: string | null }[]);
      const lista = (qs ?? []).map((q) => ({
        vale: q.property_id && vigentePor.get(q.property_id as string) === "approved" && q.document_status !== "approved"
          ? "o documento aprovado deste imóvel continua valendo"
          : undefined,
        imovel: (q.properties as unknown as { title?: string } | null)?.title ?? "(anúncio ainda sem título)",
        documento: ({ none: "não enviado", pending: "em análise", approved: "aprovado", rejected: "reprovado" } as Record<string, string>)[q.document_status as string] ?? q.document_status,
        motivo: q.document_review_reason,
        enviado_em: data(q.document_uploaded_at as string),
        conferido_em: data(q.document_reviewed_at as string),
      }));
      return { conteudo: lista.length ? json(lista) : "Nenhum documento de imóvel enviado." };
    },
    ver_status_anuncio: async (input) => {
      if (!uid) return SEM_CONTA;
      // Prontidão da fonte única (a mesma de Meus imóveis e do Publicar), só dos imóveis DESTA pessoa.
      let q = admin.from("properties").select("id, title, status").eq("owner_id", uid).limit(10);
      if (typeof input.imovel_id === "string" && input.imovel_id) q = q.eq("id", input.imovel_id);
      const { data: props } = await q;
      if (!props?.length) return { conteudo: "Nenhum anúncio desta pessoa." };
      const prontidao = await prontidaoDosImoveis(admin, uid, props.map((p) => p.id as string));
      const lista = props.map((p) => {
        const pr = prontidao.get(p.id as string);
        return {
          id: p.id,
          imovel: p.title,
          status: ({ draft: "rascunho", active: "publicado", paused: "pausado" } as Record<string, string>)[p.status as string] ?? p.status,
          pode_publicar: pr?.podePublicar ?? false,
          falta_para_publicar: pr?.faltam ?? [],
          opcional_para_melhorar_nao_bloqueia: pr?.melhorar ?? [],
        };
      });
      return { conteudo: json(lista) };
    },
    // 49-C1: a entrada é por código. Nada de link de confirmação: manda o código de acesso (o mesmo e-mail da tela
    // de entrada), com o limite da Viva (24 h) e o mesmo limite de envios por hora da rota /api/auth/codigo.
    enviar_codigo_acesso: async () => {
      const { email, userId } = await emailDaConta(admin, c);
      if (!email || !userId) return { conteudo: SEM_LOGIN_EMAIL };
      const emailHash = createHash("sha256").update(`codigo:${email.trim().toLowerCase()}`).digest("hex").slice(0, 32);
      const porHora = await avaliarEnvioCodigo(emailHash, `viva:${userId}`, situacaoLimite);
      if (!porHora || !(await consumirLimite(`viva:reenvio:${userId}`, LIMITE_ACOES_VIVA.reenvio, DIA))) {
        await registrarAcaoViva(admin, c, "viva_limite", "código de acesso recusado: limite de envios");
        return { conteudo: `Já mandei o código ${LIMITE_ACOES_VIVA.reenvio} vezes há pouco. Peça para conferir o spam e a aba Promoções; se não chegar, passo para a equipe.`, erro: true };
      }
      const ok = await enviarCodigoPorEmail(admin, email, false, userId);
      await registrarAcaoViva(admin, c, "viva_codigo_acesso", ok ? "código enviado ao e-mail cadastrado da conta" : "falhou");
      return ok
        ? { conteudo: `Código de acesso enviado para o e-mail cadastrado na conta. É só digitar os ${TAMANHO_CODIGO} dígitos na tela Entrar; ele vale por ${TEXTO_VALIDADE_CODIGO}.` }
        : { conteudo: "Não consegui enviar o código agora.", erro: true };
    },
    enviar_link_redefinir_senha: async () => {
      const { email, userId } = await emailDaConta(admin, c);
      if (!email || !userId) return { conteudo: SEM_LOGIN_EMAIL };
      if (!(await consumirLimite(`viva:senha:${userId}`, LIMITE_ACOES_VIVA.senha, DIA))) {
        await registrarAcaoViva(admin, c, "viva_limite", "link de nova senha recusado: limite de 24h");
        return { conteudo: `Já enviei ${LIMITE_ACOES_VIVA.senha} vezes nas últimas 24 horas. Peça para conferir o spam; se não chegar, passo para a equipe.`, erro: true };
      }
      const { error } = await admin.auth.resetPasswordForEmail(email, { redirectTo: `${SITE_URL}/auth/reset` });
      await registrarAcaoViva(admin, c, "viva_link_senha", error ? "falhou" : "enviado ao e-mail cadastrado da conta");
      return error ? { conteudo: "Não consegui enviar agora.", erro: true } : { conteudo: "Link para criar uma nova senha enviado para o e-mail cadastrado na conta." };
    },
    abrir_ordem_manutencao: async (input) => {
      if (!uid) return SEM_CONTA;
      if (c.service_order_id) return { conteudo: "Já existe uma ordem de manutenção aberta neste chamado; o proprietário já foi avisado." };
      const r = await criarOrdemManutencao({
        tenantId: uid,
        contratoId: typeof input.contrato_id === "string" && input.contrato_id ? input.contrato_id : null,
        mensagem: String(input.descricao ?? ""),
        urgencia: ["urgente", "media", "baixa"].includes(String(input.urgencia)) ? (input.urgencia as UrgenciaManutencao) : undefined,
        categoria: String(input.categoria ?? "outros"),
      });
      if (!r.ok) return { conteudo: r.error, erro: true };
      c.service_order_id = r.ordem.serviceOrderId;
      await admin
        .from("chamados")
        .update({ service_order_id: r.ordem.serviceOrderId, tipo: "manutencao", contexto_tipo: "manutencao", contexto_id: r.ordem.serviceOrderId })
        .eq("id", c.id);
      await avisarProprietarioManutencao(r.ordem, agora);
      await registrarAcaoViva(admin, c, "viva_ordem_manutencao", `ordem ${r.ordem.serviceOrderId} aberta (${r.ordem.urgencia}); proprietário avisado`);
      const horas = { urgente: 4, media: 24, baixa: 72 }[r.ordem.urgencia];
      return {
        conteudo: `Ordem de manutenção aberta (${r.ordem.urgencia}) no imóvel ${r.ordem.propertyTitle}. O proprietário foi avisado por e-mail e tem até ${horas} horas para responder.`,
        efeito: { tipo: "manutencao", urgencia: r.ordem.urgencia, serviceOrderId: r.ordem.serviceOrderId },
      };
    },
    lembrar_proprietario: async (input) => {
      if (!uid) return SEM_CONTA;
      const assunto = input.assunto === "manutencao" ? "manutencao" : "candidatura";
      if (assunto === "manutencao") {
        const { data: so } = await admin
          .from("service_orders")
          .select("id, owner_id, property_id, priority, properties(title)")
          .eq("tenant_id", uid)
          .in("status", ["aberto", "visto"])
          .order("opened_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!so) return { conteudo: "Não há manutenção aberta desta pessoa." };
        // 1 lembrete a cada 24h POR ORDEM de serviço.
        if (!(await consumirLimite(`viva:lembrete:os:${so.id}`, LIMITE_ACOES_VIVA.lembrete, DIA))) return { conteudo: "Já lembrei o proprietário desta manutenção nas últimas 24 horas.", erro: true };
        await avisarProprietarioManutencao(
          { serviceOrderId: so.id as string, ownerId: so.owner_id as string, urgencia: so.priority as UrgenciaManutencao, propertyTitle: (so.properties as unknown as { title?: string } | null)?.title ?? "seu imóvel", propertyId: so.property_id as string | null },
          agora,
          true
        );
        await registrarAcaoViva(admin, c, "viva_lembrete_dono", `manutenção ${so.id}`);
        return { conteudo: "Lembrete da manutenção enviado ao proprietário." };
      }
      if (!(await consumirLimite(`viva:lembrete:candidatura:${uid}`, LIMITE_ACOES_VIVA.lembrete, DIA))) return { conteudo: "Já lembrei o proprietário nas últimas 24 horas.", erro: true };
      const { data: lead } = await admin
        .from("leads")
        .select("owner_id, property_id, created_at, properties(title, address, city)")
        .eq("tenant_id", uid)
        .eq("status", "new")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!lead) return { conteudo: "Não há candidatura aguardando resposta." };
      const { data: dono } = await admin.from("profiles").select("email, full_name").eq("id", lead.owner_id).maybeSingle();
      if (dono) {
        await notify({
          event: "new_lead",
          email: (dono.email as string | null) ?? undefined,
          name: (dono.full_name as string) ?? undefined,
          userId: lead.owner_id as string,
          pushUrl: "/dashboard/leads",
          imovelId: lead.property_id as string | null,
          subject: ASSUNTOS.lembreteInteressado,
          // E267: o lembrete diz quem aguarda (primeiro nome), sobre qual imóvel e desde quando.
          ...paraNotify(corpoLembreteInteressado({ imovel: imovelDoLead(lead), interessado: await primeiroNomeDe(admin, uid), desde: lead.created_at as string })),
        }).catch(() => null);
      }
      await registrarAcaoViva(admin, c, "viva_lembrete_dono", "candidatura");
      return { conteudo: "Lembrete da candidatura enviado ao proprietário." };
    },
    preparar_para_aprovacao: async (input) => ({
      conteudo: "Enviado para a aprovação da equipe.",
      efeito: {
        tipo: "aprovacao",
        resumo: String(input.resumo ?? "").slice(0, 1500),
        provas: Array.isArray(input.provas) ? input.provas.map((p) => String(p).slice(0, 400)).slice(0, 15) : [],
        resposta_sugerida: String(input.resposta_sugerida ?? "").slice(0, 2000),
        acao_sugerida: String(input.acao_sugerida ?? "").slice(0, 600),
      },
    }),
    escalar_humano: async (input) => ({ conteudo: "Passado para a equipe.", efeito: { tipo: "escalar", motivo: String(input.motivo ?? "a Viva pediu ajuda").slice(0, 200) } }),
  };
}

// ── Gravar o resultado ─────────────────────────────────────────────────────
function custoTexto(r: ResultadoViva): string {
  const usd = custoUsd(modeloViva(), r.uso);
  return usd === null ? "" : ` · custo estimado R$ ${(usd * cotacaoDolar()).toFixed(3).replace(".", ",")}`;
}

function notaInterna(r: ResultadoViva): string {
  const linhas = [
    `Viva · rota: ${r.rota} (${r.motivo}) → ${r.destino === "ia" ? "Viva segue" : r.destino === "aprovacao" ? "fila de aprovação" : "equipe"}`,
    `Fontes: ${r.fontes.length ? r.fontes.join(", ") : "fontes oficiais do prompt (FAQ, planos, regras)"}`,
    r.acoes.length ? `Ações: ${r.acoes.join(", ")}` : "",
    r.bloqueio ? `Resposta da IA barrada: ${r.bloqueio}` : "",
    r.uso.chamadas ? `Uso: ${r.uso.chamadas} chamada(s) ao ${modeloViva()}, ${r.uso.entrada + r.uso.cacheEscrita + r.uso.cacheLida} tokens de entrada (${r.uso.cacheLida} do cache), ${r.uso.saida} de saída${custoTexto(r)}` : "",
  ];
  if (r.aprovacao) {
    linhas.push(
      "",
      `APROVAÇÃO — ${r.aprovacao.tipo ? ROTULO_APROVACAO[r.aprovacao.tipo] : "pedido"}`,
      `Resumo: ${r.aprovacao.resumo}`,
      r.aprovacao.provas.length ? `Provas:\n${r.aprovacao.provas.map((p) => `• ${p}`).join("\n")}` : "Provas: (nenhuma reunida)",
      `Ação sugerida: ${r.aprovacao.acao_sugerida}`,
      r.aprovacao.resposta_sugerida ? `Resposta sugerida:\n${r.aprovacao.resposta_sugerida}` : ""
    );
  }
  return linhas.filter((l) => l !== "").join("\n").slice(0, 5000);
}

async function aplicar(admin: Admin, c: ChamadoViva, r: ResultadoViva, agora: Date, ehAbertura: boolean): Promise<void> {
  const prioridade: Prioridade = maisUrgente(c.prioridade, r.prioridade);
  if (r.resposta) await admin.from("chamado_mensagens").insert({ chamado_id: c.id, autor: "ia", corpo: r.resposta.slice(0, 5000) });
  await admin.from("chamado_mensagens").insert({ chamado_id: c.id, autor: "ia", interno: true, corpo: notaInterna(r) });

  const mudancas: Record<string, unknown> = { prioridade, atualizado_em: agora.toISOString() };
  if (r.destino === "ia") {
    mudancas.status = statusAposRespostaDaViva(c.status);
    mudancas.responsavel_tipo = "ia";
    mudancas.sla_estado = "ok";
    if (!c.primeira_resposta_em) mudancas.primeira_resposta_em = agora.toISOString();
  } else {
    // Vai para uma pessoa: o relógio do prazo humano começa agora.
    const prazos = calcularPrazos(prioridade, agora);
    Object.assign(mudancas, {
      status: r.destino === "aprovacao" ? "aguardando_aprovacao" : "aberto",
      responsavel_tipo: "humano",
      primeira_resposta_em: null,
      prazo_primeira_resposta: prazos.primeiraResposta.toISOString(),
      prazo_resolucao: prazos.resolucao.toISOString(),
      sla_estado: "ok",
      alerta_enviado_em: null,
    });
  }
  await admin.from("chamados").update(mudancas).eq("id", c.id);

  const eventos: Record<string, unknown>[] = [
    { chamado_id: c.id, ator_tipo: "ia", acao: "ia_resposta", para: r.destino, detalhe: `${r.rota}: ${r.motivo}`.slice(0, 300) },
  ];
  if (prioridade !== c.prioridade) eventos.push({ chamado_id: c.id, ator_tipo: "ia", acao: "prioridade", de: c.prioridade, para: prioridade, detalhe: r.motivo });
  if (r.destino === "aprovacao") eventos.push({ chamado_id: c.id, ator_tipo: "ia", acao: "aprovacao", para: "aguardando_aprovacao", detalhe: r.aprovacao?.tipo ?? r.motivo });
  else if (r.destino === "humano") eventos.push({ chamado_id: c.id, ator_tipo: "ia", acao: r.rota === "humano" && /pessoa/.test(r.motivo) ? "pediu_humano" : "escalado", para: "humano", detalhe: r.motivo });
  if (r.acoes.includes("tentativa_injecao")) eventos.push({ chamado_id: c.id, ator_tipo: "usuario", acao: "tentativa_injecao", detalhe: "mensagem tentou mudar as regras da Viva (ignorada)" });
  await admin.from("chamado_eventos").insert(eventos);

  const resumo: ChamadoResumo = { ...c, prioridade };
  if (r.resposta) {
    const pessoa = r.destino === "ia" ? `<p style="margin:12px 0 0;"><a href="${linkPessoa(c.id)}" style="color:#1c6b3a;font-weight:600;">Falar com uma pessoa</a></p>` : "";
    await avisarUsuario(resumo, "chamado_respondido", `${linhaQuemRespondeuHtml("viva")}<p style="margin:12px 0 0;color:#334155;white-space:pre-line;">${textoEmail(r.resposta, 2500)}</p>${pessoa}`);
  }
  // P1/P2 já avisaram a equipe na abertura (PR 1); aprovação sempre avisa.
  const jaAvisada = ehAbertura && (c.prioridade === "p1" || c.prioridade === "p2") && r.destino !== "aprovacao";
  if (r.destino !== "ia" && !jaAvisada) {
    await avisarEquipe(resumo, r.destino === "aprovacao" ? `aprovação: ${r.motivo}` : r.motivo);
  }
}

/**
 * Roda a Viva na última mensagem da pessoa. Idempotente: só age se o chamado
 * está com a Viva e a última mensagem pública é da pessoa. Nunca lança.
 */
export async function rodarViva(chamadoId: string): Promise<void> {
  if (!vivaAtiva()) return;
  const admin = createAdminClient();
  if (!admin) return;
  try {
    const { data } = await admin.from("chamados").select(CAMPOS).eq("id", chamadoId).maybeSingle();
    const c = data as ChamadoViva | null;
    if (!c || c.responsavel_tipo !== "ia" || ["encerrado", "aguardando_aprovacao"].includes(c.status)) return;
    const { data: msgs } = await admin
      .from("chamado_mensagens")
      .select("autor, corpo")
      .eq("chamado_id", c.id)
      .eq("interno", false)
      .order("criado_em", { ascending: true });
    const lista = (msgs ?? []) as { autor: "usuario" | "ia" | "admin" | "sistema"; corpo: string }[];
    const ultimaPessoa = lista.map((m) => m.autor).lastIndexOf("usuario");
    if (ultimaPessoa < 0 || lista.slice(ultimaPessoa + 1).some((m) => m.autor === "ia" || m.autor === "admin")) return;
    const agora = new Date();
    // Erro técnico relatado → ordem para o Renato e o Otávio (antes de a Viva responder).
    if (relataErroTecnico(lista[ultimaPessoa].corpo)) await encaminharErroTecnico(admin, c, lista[ultimaPessoa].corpo).catch(() => null);

    if (!(await consumirLimite("viva:dia", limiteDia(), DIA))) {
      await escalarParaPessoa(c.id, "limite diário da Viva atingido", "sistema");
      return;
    }

    let nome: string | null = primeiroNome(c.visitante_nome);
    let papel: string | null = null;
    let temContratoAtivo = false;
    if (c.usuario_id) {
      const [{ data: perfil }, { data: contratos }] = await Promise.all([
        admin.from("profiles").select("full_name, role").eq("id", c.usuario_id).maybeSingle(),
        admin.from("contratos").select(COLUNAS_VIGENCIA).eq("tenant_id", c.usuario_id).in("status", ["ativo", "encerrado_em_acerto"]).limit(20),
      ]);
      nome = primeiroNome(perfil?.full_name as string | null);
      papel = ({ owner: "proprietário", tenant: "inquilino", admin: "equipe" } as Record<string, string>)[perfil?.role as string] ?? null;
      temContratoAtivo = (contratos ?? []).some((ct) => contratoPermiteManutencao(ct));
    }

    const r = await atenderViva(
      {
        texto: lista[ultimaPessoa].corpo,
        categoria: c.categoria,
        nome,
        contexto: contextoChamado({
          numero: c.numero_publico,
          categoria: c.categoria,
          canal: c.canal,
          nome,
          logado: !!c.usuario_id,
          papel,
          contexto: { tipo: c.contexto_tipo, id: c.contexto_id },
          temContratoAtivo,
          agoraBR: agoraBRTexto(agora),
        }),
        historico: lista.slice(0, ultimaPessoa),
        respostasIA: lista.filter((m) => m.autor === "ia").length,
        prioridade: c.prioridade,
        temContratoAtivo,
        iaDisponivel: true,
        agora,
        // ORDEM-DUET-1966: o chamado aberto no aplicativo (canal "app", pela regra única) é atendido sem planos.
        app: c.canal === "app",
      },
      chamarClaude(),
      ferramentasReais(admin, c, agora)
    );
    await aplicar(admin, c, r, agora, lista.filter((m) => m.autor === "usuario").length === 1);
  } catch (e) {
    console.error("[viva] falha:", e instanceof Error ? e.message : e);
    await escalarParaPessoa(chamadoId, "falha da Viva", "sistema").catch(() => null);
  }
}

/**
 * Chamado que fica com a EQUIPE (categoria sensível ou "falar com uma pessoa").
 * Roda na ABERTURA e a cada NOVA MENSAGEM da pessoa, sem esperar o admin abrir:
 * 1) abertura: acolhimento na hora (número e prazo; conta como 1ª resposta) e o
 *    "Resumo e ações" já guardado para o Daniel;
 * 2) resposta SUGERIDA pela Viva. Se for 100% oficial, sem risco, e a pessoa NÃO
 *    pediu para falar com uma pessoa, a Viva envia sozinha (com o rodapé
 *    "Responda 'pessoa'"); senão vira nota interna para "Aprovar e enviar";
 * 3) erro técnico relatado → ordem para o Renato e o Otávio;
 * 4) e-mail ao Daniel com resumo, ações e a sugestão (no máximo 1 por 15 min
 *    por chamado nas mensagens seguintes).
 * Acolhimento = texto fixo. A sugestão usa a IA só com a Viva ligada e dentro do
 * teto diário; no laboratório vira um rascunho simulado.
 */
export async function responderNaEquipe(chamadoId: string, momento: "abertura" | "mensagem" = "abertura"): Promise<void> {
  const admin = createAdminClient();
  if (!admin) return;
  let c: (ChamadoViva & { criado_em: string }) | null = null;
  try {
    const { data } = await admin.from("chamados").select(`${CAMPOS}, criado_em`).eq("id", chamadoId).maybeSingle();
    c = data as (ChamadoViva & { criado_em: string }) | null;
    if (!c || c.responsavel_tipo !== "humano" || ["resolvido", "encerrado"].includes(c.status)) return;
    const { data: todas } = await admin.from("chamado_mensagens").select("autor, corpo, interno").eq("chamado_id", c.id).order("criado_em", { ascending: true });
    const publicas = ((todas ?? []) as { autor: string; corpo: string; interno: boolean }[]).filter((m) => !m.interno);
    const ultimaPessoa = publicas.map((m) => m.autor).lastIndexOf("usuario");
    if (ultimaPessoa < 0) return;
    const respondida = publicas.slice(ultimaPessoa + 1).some((m) => m.autor === "ia" || m.autor === "admin");
    if (momento === "abertura" && publicas.some((m) => m.autor === "ia" || m.autor === "admin")) return; // idempotente
    if (momento === "mensagem" && respondida) return;
    const agora = new Date();
    const rotulo = categoriaDef(c.categoria)?.rotulo ?? "atendimento";
    const textoPessoa = publicas.filter((m) => m.autor === "usuario").map((m) => m.corpo).join("\n");
    const ultimaMsg = publicas[ultimaPessoa].corpo;

    // Pediu PESSOA (na abertura ou agora): nunca resposta da IA; prioridade +1 (uma vez).
    const { count: jaPediu, error: erroPediu } = await admin.from("chamado_eventos").select("id", { count: "exact", head: true }).eq("chamado_id", c.id).eq("acao", "pediu_humano");
    // Leitura falha conta como "pediu": na dúvida, a Viva nunca responde sozinha a quem pode ter pedido uma pessoa
    // (e a prioridade não sobe de novo).
    let pediuPessoa = erroPediu ? true : (jaPediu ?? 0) > 0;
    let pediuAgora = false;
    if (momento === "mensagem" && !pediuPessoa && pedePessoaNoTexto(ultimaMsg)) {
      pediuPessoa = true;
      pediuAgora = true;
      const nova = prioridadeAcima(c.prioridade);
      await admin.from("chamados").update({ prioridade: nova, status: "em_andamento", atualizado_em: agora.toISOString() }).eq("id", c.id);
      await admin.from("chamado_eventos").insert({ chamado_id: c.id, ator_tipo: "usuario", acao: "pediu_humano", de: c.prioridade, para: nova, detalhe: "pediu para falar com uma pessoa no chamado" });
      await admin.from("chamado_mensagens").insert({ chamado_id: c.id, autor: "sistema", corpo: `${RESPOSTA_PESSOA} ${frasePrazo(nova)}` });
      c = { ...c, prioridade: nova };
    }

    // Erro técnico relatado → ordem para o Renato (corrige) e o Otávio (acompanha).
    const erroTecnico = relataErroTecnico(momento === "abertura" ? textoPessoa : ultimaMsg);
    if (erroTecnico) await encaminharErroTecnico(admin, c, momento === "abertura" ? textoPessoa : ultimaMsg);

    // Resumo e ações já prontos quando o Daniel abrir (só na abertura).
    let resumo: ResumoChamado | null = null;
    if (momento === "abertura") {
      const g = await gerarResumo(c.id).catch(() => null);
      if (g) {
        resumo = g.resumo;
        await admin.from("chamado_mensagens").insert({ chamado_id: c.id, autor: "ia", interno: true, simulacao: g.simulacao, corpo: notaResumo(g.resumo) });
        await registrarAcaoViva(admin, c, "resumo_ia", "gerado na abertura");
      }
    }

    // Sugestão: IA (Viva ligada, dentro do teto) ou, no laboratório, só textos oficiais.
    let texto: string | null = null;
    let fontes: string[] = [];
    let aviso: string | null = null;
    let simulacao = false;
    if (vivaAtiva() && (await consumirLimite("viva:dia", limiteDia(), DIA))) {
      const s = await sugerirRascunho(c.id).catch(() => null); // sem leitura: sem rascunho (a equipe responde)
      if (s?.ok && s.texto) {
        texto = s.texto;
        fontes = s.fontes.map((f) => rotuloFerramenta(f.ferramenta));
        aviso = s.aviso;
      }
    } else if (integracoesSimuladas()) {
      texto = sugestaoPorRegra(momento === "abertura" ? textoPessoa : ultimaMsg, primeiroNome(c.visitante_nome), !c.usuario_id);
      simulacao = true;
    }

    // Resposta 100% oficial e sem risco → a Viva responde sozinha (decisão do Daniel,
    // 07/10) — MENOS quando a pessoa pediu para falar com uma pessoa.
    // Erro técnico: a resposta "oficial" genérica não ajuda — fica com a equipe (o Renato já recebeu a ordem).
    const motivo = pediuPessoa ? "pediu para falar com uma pessoa" : erroTecnico ? "erro técnico (encaminhado ao Renato)" : motivoParaAprovacao(momento === "abertura" ? textoPessoa : ultimaMsg, texto, aviso);
    const sozinha = !motivo && !!texto;
    if (momento === "abertura") {
      await admin.from("chamado_mensagens").insert({
        chamado_id: c.id,
        autor: "ia",
        corpo: textoAcolhimento({ numero: c.numero_publico, rotulo, prazo: prazoPrometido(new Date(c.criado_em)), respondidoPelaViva: sozinha }),
      });
    }
    const mud: Record<string, unknown> = { atualizado_em: agora.toISOString() };
    if (!c.primeira_resposta_em) mud.primeira_resposta_em = agora.toISOString();
    if (sozinha) mud.status = statusAposRespostaDaViva(c.status); // a Viva responder não muda o status: segue "Aberto" (F22)
    await admin.from("chamados").update(mud).eq("id", c.id);

    if (sozinha) {
      const resposta = `${texto!.slice(0, 4800)}\n\n${RODAPE_AUTOMATICO}`;
      await admin.from("chamado_mensagens").insert({ chamado_id: c.id, autor: "ia", simulacao, corpo: resposta });
      await registrarAcaoViva(admin, c, "respondido_viva", `respondido pela Viva (informação oficial)${fontes.length ? ` · fontes: ${fontes.join(", ")}` : ""}`);
      await avisarUsuario(c as unknown as ChamadoResumo, "chamado_respondido", `${linhaQuemRespondeuHtml("viva")}<blockquote style="margin:12px 0 0;padding:10px 14px;border-left:3px solid #1c6b3a;color:#334155;">${textoEmail(resposta, 1600)}</blockquote>`);
    } else {
      if (momento === "abertura") await registrarAcaoViva(admin, c, "acolhido", `acolhimento automático; aguarda o Daniel: ${motivo ?? "sem sugestão"}`);
      if (texto) {
        await admin.from("chamado_mensagens").insert({ chamado_id: c.id, autor: "ia", interno: true, simulacao, corpo: notaSugestao(texto, fontes) });
        await registrarAcaoViva(admin, c, "sugestao_ia", `sugestão para aprovar (${motivo})${fontes.length ? ` · fontes: ${fontes.join(", ")}` : ""}`);
      }
    }

    // E-mail ao Daniel: resumo, ações e a sugestão (ou o que a Viva já respondeu).
    // Pedido de pessoa avisa sempre; as outras mensagens, no máximo 1 e-mail por 15 min.
    const podeAvisar = momento === "abertura" || pediuAgora || (await situacaoLimite(`equipe-msg:${c.id}`, 1, JANELA_AVISO_EQUIPE_S)) !== "estourou";
    if (podeAvisar) {
      const motivoEmail =
        momento === "abertura"
          ? `novo chamado · ${rotulo}${pediuPessoa ? " · pediu uma pessoa" : ""}${sozinha ? " · a Viva já respondeu" : ""}`
          : pediuAgora
            ? "a pessoa pediu para falar com alguém"
            : sozinha
              ? "nova mensagem · a Viva já respondeu"
              : "nova mensagem da pessoa";
      await avisarEquipe(
        c as unknown as ChamadoResumo,
        motivoEmail,
        htmlAvisoEquipe({ numero: c.numero_publico, assunto: c.assunto, motivo: motivoEmail, linkAdmin: `${SITE_URL}/admin/atendimento/${c.id}`, resumo, sugestao: texto, respondidaPelaViva: sozinha })
      );
    }
  } catch (e) {
    console.error("[viva] equipe:", e instanceof Error ? e.message : e);
    // Sem a parte automática, o Daniel ainda precisa saber do chamado.
    if (c) await avisarEquipe(c as unknown as ChamadoResumo, momento === "abertura" ? "novo chamado (sem a sugestão da Viva)" : "nova mensagem da pessoa").catch(() => null);
  }
}

/** Compatível com quem já chamava: só a abertura. */
export async function acolherNaEquipe(chamadoId: string): Promise<void> {
  return responderNaEquipe(chamadoId, "abertura");
}

/**
 * Erro técnico relatado no chamado: uma ordem para o Renato (corrige e abre PR)
 * e outra para o Otávio (acompanha), com o código do chamado, a URL e a
 * mensagem SEM dado pessoal. Uma vez por chamado. O P1 do Renato, com a 0087,
 * dispara a rotina dele na hora (encaminhamento urgente).
 */
async function encaminharErroTecnico(admin: Admin, c: ChamadoViva, mensagem: string): Promise<void> {
  const { count, error: erroJa } = await admin.from("chamado_eventos").select("id", { count: "exact", head: true }).eq("chamado_id", c.id).eq("acao", "erro_tecnico");
  // Sem saber se já encaminhou, não encaminha de novo: ordens em dobro ao Renato (P1, dispara na hora) e ao Otávio.
  // O chamado continua com a equipe (o erro técnico já tira a resposta automática).
  if (erroJa || (count ?? 0) > 0) return;
  const url = urlDoErro(mensagem) ?? (c.contexto_tipo && c.contexto_id ? `${c.contexto_tipo} ${c.contexto_id}` : null);
  for (const [para, prioridade] of [["renato", "P1"], ["otavio", "P2"]] as const) {
    const texto = textoOrdemErro({ numero: c.numero_publico, url, mensagem, para });
    // Com a 0087: origem = Viva e prioridade (o Renato é disparado na hora). Sem ela, ordem simples.
    const { error } = await admin.from("agentes_ordens").insert({ agente_slug: para, texto, origem_slug: "viva", prioridade });
    if (error) await admin.from("agentes_ordens").insert({ agente_slug: para, texto });
  }
  await registrarAcaoViva(admin, c, "erro_tecnico", `erro técnico encaminhado ao Renato e ao Otávio${url ? ` · ${url}` : ""}`);
}

/** Passa o chamado para uma pessoa (botão, link do e-mail ou falha). */
export async function escalarParaPessoa(chamadoId: string, motivo: string, ator: "usuario" | "sistema", atorId?: string | null): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;
  const { data } = await admin.from("chamados").select(CAMPOS).eq("id", chamadoId).maybeSingle();
  const c = data as ChamadoViva | null;
  if (!c || c.status === "encerrado") return false;
  if (c.responsavel_tipo === "humano" && c.status !== "resolvido" && c.status !== "aguardando_usuario") return true; // já está com a equipe
  const agora = new Date();
  // Pediu pessoa: a prioridade sobe um nível (decisão do Daniel, 07/10).
  const prioridade = ator === "usuario" ? prioridadeAcima(c.prioridade) : c.prioridade;
  const prazos = calcularPrazos(prioridade, agora);
  await admin
    .from("chamados")
    .update({
      responsavel_tipo: "humano",
      prioridade,
      status: "aberto",
      primeira_resposta_em: null,
      prazo_primeira_resposta: prazos.primeiraResposta.toISOString(),
      prazo_resolucao: prazos.resolucao.toISOString(),
      sla_estado: "ok",
      alerta_enviado_em: null,
      atualizado_em: agora.toISOString(),
    })
    .eq("id", c.id);
  await admin.from("chamado_mensagens").insert({ chamado_id: c.id, autor: "sistema", corpo: `${RESPOSTA_PESSOA} ${frasePrazo(prioridade)}` });
  await admin.from("chamado_eventos").insert({ chamado_id: c.id, ator_tipo: ator, ator_id: atorId ?? null, acao: ator === "usuario" ? "pediu_humano" : "escalado", de: c.prioridade, para: ator === "usuario" ? prioridade : "humano", detalhe: motivo });
  await avisarEquipe({ ...c, prioridade }, ator === "usuario" ? "a pessoa pediu para falar com alguém" : motivo);
  return true;
}

// ── Copiloto da equipe ─────────────────────────────────────────────────────
/**
 * Rascunho da próxima resposta da EQUIPE (botão "Sugerir resposta"). Só lê:
 * as ferramentas de ação nem chegam ao modelo. Não grava mensagem nenhuma —
 * quem envia é a pessoa da equipe, depois de ver o texto e as fontes.
 */
const MSG_RASCUNHO_SEM_LEITURA = "Não foi possível ler o chamado para o rascunho.";

export async function sugerirRascunho(chamadoId: string): Promise<Sugestao | null> {
  if (!vivaAtiva()) return null;
  const admin = createAdminClient();
  if (!admin) return null;
  // Achado 103: qualquer leitura que falha LANÇA — a IA nunca escreve o rascunho sem a conversa, o perfil ou o contrato
  // (sem eles, responderia "não há contrato ativo" ou ignoraria o que a pessoa já disse).
  const { data, error } = await admin.from("chamados").select(CAMPOS).eq("id", chamadoId).maybeSingle();
  if (error) throw new Error(MSG_RASCUNHO_SEM_LEITURA);
  const c = data as ChamadoViva | null;
  if (!c) return null;
  const { data: msgs, error: erroMsgs } = await admin.from("chamado_mensagens").select("autor, corpo, interno").eq("chamado_id", c.id).order("criado_em", { ascending: true });
  if (erroMsgs) throw new Error(MSG_RASCUNHO_SEM_LEITURA);
  const agora = new Date();
  let nome: string | null = primeiroNome(c.visitante_nome);
  let papel: string | null = null;
  let temContratoAtivo = false;
  if (c.usuario_id) {
    const [{ data: perfil, error: e1 }, { data: contratos, error: e2 }] = await Promise.all([
      admin.from("profiles").select("full_name, role").eq("id", c.usuario_id).maybeSingle(),
      admin.from("contratos").select(COLUNAS_VIGENCIA).eq("tenant_id", c.usuario_id).in("status", ["ativo", "encerrado_em_acerto"]).limit(20),
    ]);
    if (e1 || e2) throw new Error(MSG_RASCUNHO_SEM_LEITURA);
    nome = primeiroNome(perfil?.full_name as string | null);
    papel = ({ owner: "proprietário", tenant: "inquilino", admin: "equipe" } as Record<string, string>)[perfil?.role as string] ?? null;
    temContratoAtivo = (contratos ?? []).some((ct) => contratoPermiteManutencao(ct));
  }
  const contexto = contextoChamado({
    numero: c.numero_publico,
    categoria: c.categoria,
    canal: c.canal,
    nome,
    logado: !!c.usuario_id,
    papel,
    contexto: { tipo: c.contexto_tipo, id: c.contexto_id },
    temContratoAtivo,
    agoraBR: agoraBRTexto(agora),
  });
  const conversa = transcricaoParaRascunho(contexto, (msgs ?? []) as { autor: "usuario" | "ia" | "admin" | "sistema"; corpo: string; interno: boolean }[]);
  return sugerirRespostaMotor(conversa, chamarClaude(), ferramentasReais(admin, c, agora));
}

/**
 * "Devolver para a Viva" (só P3/P4). Se a última palavra é da pessoa, quem
 * chama roda a Viva logo depois (after); senão, ela responde na próxima mensagem.
 */
export async function devolverChamadoParaViva(chamadoId: string, adminId: string): Promise<{ ok: true; respondeAgora: boolean } | { ok: false; error: string }> {
  if (!vivaAtiva()) return { ok: false, error: "A Viva está desligada (ATENDIMENTO_IA_ATIVO)." };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "Indisponível." };
  const { data } = await admin.from("chamados").select(CAMPOS).eq("id", chamadoId).maybeSingle();
  const c = data as ChamadoViva | null;
  if (!c) return { ok: false, error: "Chamado não encontrado." };
  const pode = podeDevolverParaViva(c.prioridade, c.status);
  if (!pode.ok) return { ok: false, error: pode.motivo ?? "Não pode voltar para a Viva." };
  const { data: msgs, error: erroMsgs } = await admin.from("chamado_mensagens").select("autor").eq("chamado_id", c.id).eq("interno", false).order("criado_em", { ascending: true });
  // Sem as mensagens, não dá para saber se a pessoa espera resposta: devolver assim deixaria a última mensagem sem a
  // resposta da Viva (e o status errado).
  if (erroMsgs) return { ok: false, error: "Não foi possível ler as mensagens do chamado agora. Tente de novo." };
  const autores = ((msgs ?? []) as { autor: string }[]).map((m) => m.autor);
  const ultimaPessoa = autores.lastIndexOf("usuario");
  const respondeAgora = ultimaPessoa >= 0 && !autores.slice(ultimaPessoa + 1).some((a) => a === "ia" || a === "admin");
  await admin
    .from("chamados")
    .update({ responsavel_tipo: "ia", status: respondeAgora ? "em_andamento" : statusAposRespostaDaViva(c.status), sla_estado: "ok", atualizado_em: new Date().toISOString() })
    .eq("id", c.id);
  await admin.from("chamado_eventos").insert({ chamado_id: c.id, ator_tipo: "admin", ator_id: adminId, acao: "devolvido_ia", de: "humano", para: "ia", detalhe: respondeAgora ? "a Viva responde agora" : "a Viva responde na próxima mensagem" });
  return { ok: true, respondeAgora };
}

/**
 * "Resumo e ações" do chamado. Com a Viva ligada, a IA resume a conversa
 * pública (sem notas internas, sem dados pessoais); sem IA ou se falhar,
 * resumo por regras. Quem guarda como nota é a action (atendimento-actions).
 */
export async function gerarResumo(chamadoId: string): Promise<{ resumo: ResumoChamado; simulacao: boolean } | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  // Resíduo da varredura: a falha da leitura LANÇA (nunca resumo de uma conversa vazia gravado como nota).
  const { data, error: erroChamado } = await admin.from("chamados").select(CAMPOS).eq("id", chamadoId).maybeSingle();
  if (erroChamado) throw new Error("Não foi possível ler o chamado.");
  const c = data as ChamadoViva | null;
  if (!c) return null;
  const { data: msgs, error: erroMsgs } = await admin.from("chamado_mensagens").select("autor, corpo, interno").eq("chamado_id", c.id).eq("interno", false).order("criado_em", { ascending: true });
  if (erroMsgs) throw new Error("Não foi possível ler as mensagens do chamado.");
  const lista = (msgs ?? []) as { autor: "usuario" | "ia" | "admin" | "sistema"; corpo: string; interno: boolean }[];
  const textoPessoa = lista.filter((m) => m.autor === "usuario").map((m) => m.corpo).join("\n");
  const regras = () => resumoPorRegra(textoPessoa, !c.usuario_id);
  if (!vivaAtiva()) return { resumo: regras(), simulacao: integracoesSimuladas() };
  if (!(await consumirLimite("viva:dia", limiteDia(), DIA))) return { resumo: regras(), simulacao: false };
  try {
    const modelo = modeloViva();
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 45_000, maxRetries: 1 });
    const contexto = `Chamado ${c.numero_publico} · categoria ${c.categoria} · prioridade ${c.prioridade} · ${c.usuario_id ? "pessoa com conta" : "visitante sem conta"}`;
    const res = await client.beta.messages.create({
      model: modelo,
      max_tokens: 1200,
      ...(aceitaEsforco(modelo) ? { output_config: { effort: "low" as const } } : {}),
      ...(aceitaReserva(modelo) ? { betas: ["server-side-fallback-2026-06-01"], fallbacks: [{ model: "claude-opus-4-8" }] } : {}),
      system: SYSTEM_RESUMO,
      messages: [{ role: "user", content: transcricaoParaRascunho(contexto, lista) }],
    });
    const bruto = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    return { resumo: lerResumo(bruto, "ia") ?? regras(), simulacao: false };
  } catch (e) {
    console.error("[viva] resumo:", e instanceof Error ? e.message : e);
    return { resumo: regras(), simulacao: false };
  }
}

/** E267: o imóvel da candidatura para o lembrete (título · bairro, cidade). */
function imovelDoLead(lead: unknown) {
  const p = (lead as { properties?: { title?: string | null; address?: string | null; city?: string | null } | null } | null)?.properties;
  return p ? { id: (lead as { property_id?: string | null } | null)?.property_id ?? null, titulo: p.title, bairro: p.address, cidade: p.city } : null;
}

/** E267: só o primeiro nome do interessado (privacidade: nunca o nome inteiro nem o contato). */
async function primeiroNomeDe(admin: NonNullable<ReturnType<typeof createAdminClient>>, id: string): Promise<string | null> {
  const { data } = await admin.from("profiles").select("full_name").eq("id", id).maybeSingle();
  return String((data as { full_name?: string | null } | null)?.full_name ?? "").trim().split(/\s+/)[0] || null;
}
