"use server";

import { envioDaCandidatura } from "@/lib/candidaturas-envio";
import { diasValidos } from "@/lib/estadia-em-dias";
import { COLUNAS_ESTADO_CONTRATO, estadoDoContratoUnico, type LinhaEstadoContrato } from "@/lib/contrato-estado";
import { taxaDoDonoAgora, MSG_TAXA_SEM_LEITURA } from "@/lib/cobranca/taxa-servidor";
import { createClient } from "@/lib/supabase/server";
import { usuarioDaLeitura } from "@/lib/supabase/usuario-da-leitura";
import { createAdminClient } from "@/lib/supabase/admin";
import { corpoDoEmailDaCandidatura } from "@/lib/data/candidatura-email";
import { periodoDaCandidatura } from "@/lib/notifications/dados-candidatura";
import { notify } from "@/lib/notifications";
import { COMISSAO_POR_PLANO, plano as planoPorId, type PlanoId } from "@/config/planos";
import { taxaDaEstadia } from "@/lib/fechamento/proposta-do-fechamento";
import { planoDoProprietario } from "@/lib/data/plano-efetivo";
import { situacaoCandidatura, type RotuloCandidatura } from "@/lib/candidaturas/status";
import { getPropertyForOwner } from "@/lib/data/properties";
import { formatDocNumber } from "@/lib/documents";
import type { Property } from "@/lib/types";
import { erroBancoPT } from "@/lib/erros-banco";
import { inicioSugerido } from "@/lib/inicio-estadia";
import { hojeBR } from "@/lib/utils";
import { lerDocumento, temDocumento } from "@/lib/data/documento-servidor";
import { documentoCompleto, MSG_DOCUMENTO } from "@/lib/documento-pessoa";
import { docsInquilinoCompletos } from "@/lib/data/documentos-inquilino-servidor";
import { MSG_DOCS_INQUILINO } from "@/lib/documentos-inquilino";
import { PROPOSTA_FORA_DO_FECHAMENTO, preAceiteExpiradoDoLead, propostaDoFechamentoDoLead, type TermosDoAcordo } from "@/lib/data/propostas-servidor";
import { taxaDoLeadDoDono, type TaxaDoLead } from "@/lib/data/taxa-dono-servidor";
import { guardarCopiaDoAceite } from "@/lib/contrato/valores-do-aceite-servidor";
import { conflitoNoImovel, MSG_DATAS_SEM_CONFERIR } from "@/lib/data/periodo-servidor";
import { periodoDaEstadia } from "@/lib/contrato-periodo";
import { estadosIdentidade } from "@/lib/identidade/estado-servidor";
import { conversationId } from "@/lib/messages/conversation-id";
import { IDENTIDADE_INDISPONIVEL, type EstadoIdentidade } from "@/lib/identidade/estado";
import type { ContratoDoFechamento } from "@/lib/fechamento-resumo";
import { lerEstadoDoContrato } from "@/lib/data/contratos-actions";
import { contratoDoSelo, ORCAMENTO_ABERTO, type ContratoDoPedido } from "@/lib/pedido-ref";
import { imovelDoFecho } from "@/lib/contrato/fecho-do-aceite";
import { copiaParaOFecho } from "@/lib/contrato/fecho-do-aceite-servidor";
import { valoresDoFecho, type ValoresDoFecho } from "@/lib/contrato/primeiro-pagamento-do-fecho";
import { urlDaConversa } from "@/lib/notifications/url-conversa";

interface ActionResult {
  ok: boolean;
  error?: string;
  demo?: boolean;
}

/**
 * ACEITE PERSISTIDO da candidatura (autoridade no SERVIDOR — nunca no cliente).
 *
 * - Só o DONO do lead decide (checado no servidor, além da RLS).
 * - Congela o plano e a comissão vigentes NA DATA DO ACEITE (regra
 *   anti-relâmpago: o fechamento herda este snapshot; downgrade não retroage).
 * - Revela ao proprietário nome completo + foto + verificação (a foto passa a
 *   ser assinada porque `relacaoAceitaEntreServidor` reconhece o lead aceito).
 *   NUNCA revela e-mail/telefone — a conversa segue só pela plataforma.
 * - Dispara o e-mail 'candidatura aceita' ao inquilino (best-effort).
 */
export async function aceitarCandidatura(leadId: string): Promise<ActionResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre para aceitar." };

  // Carrega o lead e confirma que o solicitante é o DONO (autoridade no servidor).
  const { data: lead, error: lErr } = await supabase
    .from("leads")
    .select("id, owner_id, tenant_id, status, property_id")
    .eq("id", leadId)
    .maybeSingle();
  if (lErr) return { ok: false, error: erroBancoPT(lErr) };
  if (!lead) return { ok: false, error: "Candidatura não encontrada." };
  if (lead.owner_id !== user.id) return { ok: false, error: "Sem permissão." };
  if (lead.status !== "new") return { ok: false, error: "Esta candidatura já foi decidida." };

  // A1: a decisão é gravada pelo SERVIDOR (0057 tirou o UPDATE do dono em
  // leads — dava para trocar o inquilino ou zerar a taxa congelada).
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "Serviço indisponível." };
  // Cadastro confiável: o documento do dono vai no contrato — exigido ANTES do aceite.
  if (!(await temDocumento(admin, user.id))) return { ok: false, error: MSG_DOCUMENTO.aceitar };
  // Disponibilidade por datas (0176): a entrada desejada (estadia mínima de 1 mês) não pode cair em outro contrato ativo.
  // (O dono não lê inicio_desejado pelo RLS/grant de colunas: a leitura é do servidor, depois de provar que ele é o dono.)
  const { data: datas, error: erroDatas } = await admin.from("leads").select("property_id, inicio_desejado").eq("id", leadId).maybeSingle();
  // Achado 46: sem conseguir ler a entrada desejada, a checagem de datas não roda — não aceita em data talvez ocupada.
  if (erroDatas) return { ok: false, error: MSG_DATAS_SEM_CONFERIR };
  if (datas?.inicio_desejado) {
    const conflito = await conflitoNoImovel(admin, datas.property_id as string, periodoDaEstadia(String(datas.inicio_desejado).slice(0, 10), 1));
    if (conflito) return { ok: false, error: conflito };
  }

  // Snapshot do plano do DONO agora → congela a comissão do contrato. O plano
  // só muda pelo servidor (0057: assinatura é só leitura para o dono).
  // Assinatura ATIVA; sem ela, Profissional se Fundador nos 12 meses grátis.
  const plano = await planoDoProprietario(admin, user.id);
  // R6 (especificação da taxa, 19/10): contrato sem proposta congela a taxa da regra única de regra.ts no aceite —
  // faixa pelos imóveis ativos, queda de 30 dias e fixação do admin. Antes saía do plano (COMISSAO_POR_PLANO).
  // Achado 83: sem a taxa lida, o aceite não congela um valor de outra fonte.
  const t = await taxaDoDonoAgora(admin, user.id).catch(() => null);
  if (!t) return { ok: false, error: MSG_TAXA_SEM_LEITURA };
  const comissao = t.taxa;
  const aceitoEm = new Date().toISOString();
  const { data: aceitou, error: uErr } = await admin
    .from("leads")
    .update({
      status: "accepted",
      accepted_at: aceitoEm,
      decided_by: user.id,
      accepted_plan: plano,
      accepted_commission_rate: comissao,
      accepted_commission_origem: t.origem,
      accepted_commission_faixa: t.faixaNoFechamento.taxa,
    })
    .eq("id", leadId)
    .eq("owner_id", user.id)
    .eq("status", "new")
    .select("id");
  if (uErr) return { ok: false, error: erroBancoPT(uErr) };
  // Dois cliques (ou a proposta aceita ao mesmo tempo): só quem mudou o status avisa o morador — nunca dois e-mails.
  if (!aceitou?.length) return { ok: false, error: "Esta candidatura já foi decidida." };

  // ORDEM-2403, adendo (classe B; coordenador, 11/12/2026): os valores fixam-se na ACEITAÇÃO. Sem proposta, guarda-se
  // aqui a cópia do anúncio (aluguel, condomínio, contas fixas e limpeza) — é ela que o contrato leva e a 1.ª assinatura
  // congela, mesmo que o dono edite o anúncio depois.
  // #4563, achado A1 da Pista 3: a cópia grava-se DEPOIS de a candidatura mudar. Antes, um aceite cuja mudança falhasse
  // deixava a cópia gravada (a 0390 não a deixa trocar nem apagar), e o aceite seguinte, depois de o dono mudar o preço,
  // ficava com a cópia velha. Sem a cópia gravada, não aceita: o aceite desfaz-se, só se for este (o mesmo accepted_at),
  // e o morador não é avisado.
  if (!(await guardarCopiaDoAceite(admin, leadId, lead.property_id as string))) {
    const { error: erroDesfaz } = await admin
      .from("leads")
      .update({
        status: "new",
        accepted_at: null,
        decided_by: null,
        accepted_plan: null,
        accepted_commission_rate: null,
        accepted_commission_origem: null,
        accepted_commission_faixa: null,
      })
      .eq("id", leadId)
      .eq("status", "accepted")
      .eq("accepted_at", aceitoEm)
      .select("id");
    if (erroDesfaz) console.error("[aceitarCandidatura] desfazer o aceite sem cópia falhou", erroDesfaz.code);
    return { ok: false, error: "Não foi possível guardar os valores do aceite agora. Tente de novo." };
  }

  // E-mail ao inquilino (só para notificação; contato do inquilino é lido via
  // service role, nunca devolvido ao cliente). Best-effort — nunca quebra.
  try {
    const admin = createAdminClient();
    if (admin) {
      const { data: t } = await admin
        .from("profiles")
        .select("email, full_name")
        .eq("id", lead.tenant_id)
        .maybeSingle();
      if (t?.email) {
        // E202 (candidatura): imóvel, período e valores no corpo (antes: só o desfecho).
        const corpo = await corpoDoEmailDaCandidatura(admin, leadId, "aceita").catch(() => null);
        await notify({
          event: "candidatura_aceita",
          email: t.email,
          name: t.full_name ?? undefined,
          userId: lead.tenant_id,
          // E228: "Abrir a conversa" abre a conversa desta candidatura em Mensagens (o mesmo id que o pedido gravou).
          pushUrl: `/dashboard/mensagens?conversa=${conversationId(lead.tenant_id, user.id, lead.property_id)}`,
          imovelId: lead.property_id,
          ...(corpo ? { body: corpo.body, detailsHtml: corpo.detailsHtml, detailsText: corpo.detailsText } : {}),
        });
      }
    }
  } catch {
    /* notificação nunca quebra o fluxo */
  }

  return { ok: true };
}

/**
 * RECUSA da candidatura — persiste no servidor com o motivo (visível só ao
 * dono). Push SILENCIOSO: sem e-mail ao inquilino. Na tela dele, o estado é
 * digno ("Não seguiu adiante"), nunca "recusada".
 */
export async function recusarCandidatura(leadId: string, motivo?: string): Promise<ActionResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: true, demo: true };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Entre para recusar." };

  const { data: lead, error: lErr } = await supabase
    .from("leads")
    .select("id, owner_id, status")
    .eq("id", leadId)
    .maybeSingle();
  if (lErr) return { ok: false, error: erroBancoPT(lErr) };
  if (!lead) return { ok: false, error: "Candidatura não encontrada." };
  if (lead.owner_id !== user.id) return { ok: false, error: "Sem permissão." };
  if (lead.status !== "new") return { ok: false, error: "Esta candidatura já foi decidida." };

  // A1: gravado pelo servidor (0057), depois da checagem de dono acima.
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "Serviço indisponível." };
  const { error: uErr } = await admin
    .from("leads")
    .update({
      status: "rejected",
      rejected_at: new Date().toISOString(),
      reject_reason: motivo?.trim()?.slice(0, 500) || null,
      decided_by: user.id,
    })
    .eq("id", leadId)
    .eq("owner_id", user.id)
    .eq("status", "new");
  if (uErr) return { ok: false, error: erroBancoPT(uErr) };

  return { ok: true };
}

export interface MinhaCandidatura {
  id: string;
  propertyTitle: string;
  situacao: RotuloCandidatura;
  createdAt: string | null;
  /** E657: último envio (reenviada_em, senão a criação). */
  enviadaEm: string | null;
  /** E657: a candidatura foi reenviada (selo "Reenviada") e quando foi o primeiro envio. */
  reenviada: boolean;
  primeiroEnvioEm: string | null;
  /** Prompt 24: contrato registrado desta candidatura (aparece no cartão com o status da assinatura). */
  contrato: { id: string; status: string } | null;
  /** E1088: TODOS os contratos desta candidatura (com o E1086 pode haver mais de um), para a regra do "Pedir orçamento". */
  contratosDoPedido: ContratoDoPedido[];
  /** E1088: há orçamento desta candidatura à espera de resposta (leitura que falha conta como aberto: não mostra o botão). */
  temOrcamentoAberto: boolean;
}

/**
 * Candidaturas do INQUILINO logado — acompanhamento completo (todos os estados),
 * com o vocabulário digno da fonte única. Sem sessão/demo → lista vazia.
 */
const MSG_CANDIDATURAS_NAO_CARREGARAM = "Não foi possível carregar as suas candidaturas agora.";

/** Auditoria de erros e estados vazios, achado nº 7: com `exigir` (a tela da lista), a falha do banco LANÇA — o painel
 * mostra "Não conseguimos abrir esta tela" com "Tentar de novo" — em vez de dizer "nenhum". Sem `exigir` (home, ganhos,
 * garantias, carteira), segue a lista vazia. */
export async function listMinhasCandidaturas(opcoes: { exigir?: boolean } = {}): Promise<MinhaCandidatura[]> {
  const supabase = await createClient();
  if (!supabase) return [];
  const user = await usuarioDaLeitura(supabase, opcoes);
  if (!user) return [];

  const { data, error } = await supabase
    .from("leads")
    .select(
      `id, status, owner_id, property_id, created_at, reenviada_em,
       property:properties!leads_property_id_fkey ( title )`,
    )
    .eq("tenant_id", user.id)
    .order("created_at", { ascending: false });
  if (error && opcoes.exigir) throw new Error(MSG_CANDIDATURAS_NAO_CARREGARAM);
  if (error || !data) return [];

  // "Em análise" = o dono já mandou mensagem ao inquilino nesse imóvel. Uma
  // consulta só: conjunto de (dono, imóvel) que já falaram com o inquilino.
  const { data: msgs } = await supabase
    .from("messages")
    .select("sender_id, property_id")
    .eq("receiver_id", user.id);
  const engajou = new Set((msgs ?? []).map((m) => `${m.sender_id}_${m.property_id}`));
  // Contrato de cada candidatura (o RLS deixa o inquilino ler os próprios contratos).
  const { data: contratos } = await supabase
    .from("contratos")
    .select(`id, lead_id, created_at, ${COLUNAS_ESTADO_CONTRATO}`)
    .eq("tenant_id", user.id);
  // O selo do contrato pela fonte única (o mesmo de Contratos e da página do contrato).
  // E1088 (ORDEM-DUET-728): o selo vem do contrato que conta na regra (o mais recente entre os não cancelados), não do
  // último que a consulta devolve.
  type LinhaContrato = { id: string; lead_id: string | null; created_at: string | null } & LinhaEstadoContrato;
  const porLead = new Map<string, LinhaContrato[]>();
  for (const c of (contratos ?? []) as unknown as LinhaContrato[]) {
    if (!c.lead_id) continue;
    porLead.set(c.lead_id, [...(porLead.get(c.lead_id) ?? []), c]);
  }
  const contratoDoLead = new Map<string, { id: string; status: string }>();
  for (const [lead, lista] of porLead) {
    const c = contratoDoSelo(lista);
    if (c) contratoDoLead.set(lead, { id: c.id, status: estadoDoContratoUnico(c, "inquilino").selo });
  }
  // E1088: o Map acima guarda um contrato por candidatura (o selo); a regra do "Pedir orçamento" precisa de todos.
  const contratosDoLead = new Map<string, ContratoDoPedido[]>();
  for (const c of (contratos ?? []) as unknown as ({ lead_id: string | null } & LinhaEstadoContrato)[]) {
    if (!c.lead_id) continue;
    const lista = contratosDoLead.get(c.lead_id) ?? [];
    lista.push({ status: c.status ?? null, assinadoProprietarioEm: c.assinado_proprietario_em ?? null, assinadoInquilinoEm: c.assinado_inquilino_em ?? null });
    contratosDoLead.set(c.lead_id, lista);
  }
  // E1088: as candidaturas com orçamento em aberto (a mesma lista de estados do servidor).
  const leadIds = (data as unknown as { id: string }[]).map((r) => r.id);
  const { data: abertos, error: erroAbertos } = leadIds.length
    ? await supabase.from("propostas").select("lead_id").in("lead_id", leadIds).in("status", ORCAMENTO_ABERTO)
    : { data: [], error: null };
  const comOrcamentoAberto = new Set(((abertos ?? []) as { lead_id: string | null }[]).map((p) => p.lead_id));

  type Row = {
    id: string;
    status: string;
    owner_id: string;
    property_id: string;
    created_at: string | null;
    reenviada_em: string | null;
    property: { title: string | null } | null;
  };
  return (data as unknown as Row[]).map((r) => ({
    id: r.id,
    propertyTitle: r.property?.title ?? "Imóvel",
    situacao: situacaoCandidatura(r.status, engajou.has(`${r.owner_id}_${r.property_id}`)),
    createdAt: r.created_at,
    // E657: a data de envio que a pessoa vê é a do último envio (o reenvio, se houve); a criação segue em createdAt.
    ...envioDaCandidatura(r.created_at, r.reenviada_em),
    contrato: contratoDoLead.get(r.id) ?? null,
    contratosDoPedido: contratosDoLead.get(r.id) ?? [],
    temOrcamentoAberto: !!erroAbertos || comOrcamentoAberto.has(r.id),
  }));
}

/** Número de contrato determinístico a partir do id da candidatura aceita. */
function numeroContrato(leadId: string, acceptedAt: string | null): string {
  const ano = Number((acceptedAt ?? "").slice(0, 4)) || 2026;
  let h = 0;
  for (const c of leadId) h = (h * 31 + c.charCodeAt(0)) % 10000;
  return formatDocNumber("contrato", ano, h || 1);
}

/**
 * Contexto do FECHAMENTO a partir de uma candidatura ACEITA real. Autoridade no
 * servidor: só o dono da candidatura, e SÓ com status 'accepted'. Herda imóvel,
 * partes e valores; a comissão é a CONGELADA no aceite (não o plano atual —
 * regra anti-relâmpago). Sem candidatura aceita → null (o fechamento não existe
 * sem ela; fim do imóvel-amostra fixo).
 */
export interface FechamentoContexto {
  leadId: string;
  property: Property;
  tenantName: string;
  planoId: string;
  planoNome: string;
  comissaoRate: number; // 0..1, congelada no aceite
  acceptedAt: string | null;
  contractNumber: string;
  /** Cadastro confiável: o que falta (CPF/CNPJ do dono ou do inquilino) para gerar o contrato. */
  documentoPendente?: { quem: "dono" | "inquilino"; mensagem: string } | null;
  /** F37: data de início que o Fechamento abre preenchida (a da candidatura, se ainda vale; senão hoje). */
  inicioSugerido?: string;
  /** Prompt 17: proposta ACEITA desta candidatura — o fechamento abre com estes valores, sem redigitar. */
  proposta?: { id: string; numero: string; valorMensal: number; meses: number; dataEntrada: string; termos?: TermosDoAcordo | null } | null;
  /** Prompt 8: quantas pessoas vão morar, da candidatura (o Fechamento abre com o número). */
  ocupantesSugerido?: number | null;
  /** E202 (candidatura): meses do período escolhido na candidatura (entrada → saída); o Fechamento abre com ele. */
  mesesSugerido?: number | null;
  /** E655: os dias EXATOS da janela da candidatura (o Fechamento sem proposta os respeita, não os meses arredondados). */
  diasSugerido?: number | null;
  /** PROP-3 (E118): identidade do INQUILINO, pela mesma fonte de Interessados (estadosIdentidade). */
  identidadeInquilino?: EstadoIdentidade | null;
  /** E1064: identidade de QUEM ESTÁ FECHANDO (o dono), pela mesma fonte única — confirmada, o passo 1 não pede clique. */
  identidadePropria?: EstadoIdentidade | null;
  /** E1064: o contrato que esta candidatura já tem (gerado antes), com a situação real — o Fechamento reaberto di-la. */
  contratoExistente?: ContratoDoFechamento | null;
  /** E1141: a estadia escolhida com `p` (validada); o assistente manda-a ao contrato, ao registro e à taxa. null = sem `p`. */
  propostaDaUrl?: string | null;
  /** Proposta e contrato, fatia 3: de onde vêm os valores do 1.º pagamento (proposta, cópia do aceite ou anúncio). */
  valoresDoFecho?: ValoresDoFecho;
  /** Proposta e contrato, fatia 3: a MESMA conversa das Mensagens com o morador ("Tirar dúvidas com …"). */
  conversaUrl?: string | null;
}

export async function getFechamentoContext(
  leadId?: string,
  propostaId?: string | null,
): Promise<FechamentoContexto | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // A candidatura aceita mais recente do dono (ou a apontada por leadId).
  let q = supabase
    .from("leads")
    .select("id, tenant_id, property_id, accepted_at")
    .eq("owner_id", user.id)
    .eq("status", "accepted")
    .order("accepted_at", { ascending: false })
    .limit(1);
  if (leadId) q = q.eq("id", leadId);
  const { data: lead, error: erroLead } = await q.maybeSingle();
  // Achado 109: a falha LANÇA (error.tsx) — nunca "nenhuma candidatura aceita" no Fechamento por engano.
  if (erroLead) throw new Error("Não foi possível ler a candidatura aceita.");
  if (!lead) return null;

  // E968: pré-aceitação expirada = a candidatura voltou ao dono. Sem Fechamento (que mostraria o preço do anúncio no
  // lugar do congelado) até a reabertura. Falha de leitura LANÇA (error.tsx), como a da candidatura (achado 109).
  const adminPre = createAdminClient();
  if (adminPre && (await preAceiteExpiradoDoLead(adminPre, lead.id as string))) return null;

  // Imóvel (escopo do dono) — fonte real do card, valores e tipo.
  const property = await getPropertyForOwner(lead.property_id as string);
  if (!property) return null;

  // Nome do inquilino: revelado pós-aceite (nome completo). Lido via service
  // role (só exibição ao dono habilitado) — nunca contato.
  let tenantName = "Candidato(a)";
  let documentoPendente: FechamentoContexto["documentoPendente"] = null;
  let inicioDesejado: string | null = null;
  let proposta: FechamentoContexto["proposta"] = null;
  let ocupantesSugerido: number | null = null;
  let mesesSugerido: number | null = null;
  let diasSugerido: number | null = null;
  let identidadeInquilino: EstadoIdentidade | null = null;
  let identidadePropria: EstadoIdentidade | null = null;
  let contratoExistente: FechamentoContexto["contratoExistente"] = null;
  // Plano e taxa congelados no aceite: só pelo servidor, depois de conferir que a candidatura é deste dono (0177).
  let taxaLead: TaxaDoLead | null = null;
  // E1141: o `p` que não é uma proposta acordada desta candidatura → "não encontramos esse fechamento".
  let foraDoFecho = false;
  // E1141 (guarda 2): a taxa CONGELADA da proposta desta estadia (a do aceite é a da última aceita).
  let taxaDaProposta: number | null = null;
  try {
    const admin = createAdminClient();
    if (admin) {
      taxaLead = await taxaDoLeadDoDono(admin, user.id, lead.id as string);
      // O SELECT de leads é por coluna para o usuário; a data desejada vem pelo servidor.
      const { data: d } = await admin.from("leads").select("inicio_desejado, fim_desejado, qtd_ocupantes").eq("id", lead.id).maybeSingle();
      inicioDesejado = (d?.inicio_desejado as string | null) ?? null;
      // E202 (candidatura): o período escolhido vira o prazo do Fechamento (antes abria sempre em 4 meses).
      const janela = periodoDaCandidatura(inicioDesejado, (d?.fim_desejado as string | null) ?? null);
      mesesSugerido = janela?.meses ?? null;
      diasSugerido = janela && diasValidos(janela.dias) ? janela.dias : null;
      // E1141: a estadia DESTE fecho — a pedida com `p` (validada) ou, sem `p`, a proposta acordada mais recente.
      const lida = await propostaDoFechamentoDoLead(admin, lead.id as string, propostaId ?? null);
      if (lida === PROPOSTA_FORA_DO_FECHAMENTO) foraDoFecho = true;
      const acordada = lida === PROPOSTA_FORA_DO_FECHAMENTO ? null : lida;
      taxaDaProposta = acordada?.taxa ?? null;
      if (acordada) proposta = { id: acordada.id, numero: acordada.numero, valorMensal: acordada.valorMensal, meses: acordada.meses, dataEntrada: acordada.dataEntrada, termos: acordada.termos };
      ocupantesSugerido = (d?.qtd_ocupantes as number | null) ?? null;
      const [docDono, docInq] = await Promise.all([lerDocumento(admin, user.id), lerDocumento(admin, lead.tenant_id as string)]);
      if (!documentoCompleto(docDono)) documentoPendente = { quem: "dono", mensagem: MSG_DOCUMENTO.fecharDono };
      else if (!documentoCompleto(docInq)) documentoPendente = { quem: "inquilino", mensagem: MSG_DOCUMENTO.fecharInquilino };
      else if ((await docsInquilinoCompletos(admin, lead.id as string)) === false) documentoPendente = { quem: "inquilino", mensagem: MSG_DOCS_INQUILINO };
      const { data: t } = await admin
        .from("profiles")
        .select("full_name")
        .eq("id", lead.tenant_id)
        .maybeSingle();
      if (t?.full_name && !String(t.full_name).includes("@")) tenantName = t.full_name;
      // Leitura que falha: "não conferida agora" no Fechamento (nunca "pendente" para quem é verificado).
      // E1064: a mesma leitura traz a identidade do dono (quem fecha): se já está confirmada, o passo 1 não pede clique.
      const lidas = await estadosIdentidade(admin, [lead.tenant_id as string, user.id]).catch(() => null);
      identidadeInquilino = lidas ? (lidas.get(lead.tenant_id as string) ?? null) : IDENTIDADE_INDISPONIVEL;
      identidadePropria = lidas ? (lidas.get(user.id) ?? null) : null;
      // E1064: contrato já gerado para esta candidatura → a situação REAL dele (a fonte única do estado do contrato).
      // E1064 (perna 2): a garantia gravada no contrato vem na mesma leitura — o Resumo reaberto mostra-a, não um valor por omissão.
      // E1086: o contrato é o da PROPOSTA em curso. O contrato de outra estadia (outra proposta da mesma candidatura)
      // não aparece aqui: a proposta nova ainda vai gerar o dela.
      const doLead = admin.from("contratos").select("id, garantia").eq("lead_id", lead.id);
      const { data: ct } = await (acordada ? doLead.eq("proposta_id", acordada.id) : doLead.is("proposta_id", null)).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (ct?.id) {
        const estado = await lerEstadoDoContrato(String(ct.id), "proprietario").catch(() => null);
        const garantiaLida = ct.garantia === "caucao" || ct.garantia === "seguro_fianca" ? ct.garantia : null;
        if (estado) contratoExistente = { id: estado.id, texto: estado.texto, criadoEm: estado.criadoEm, garantia: garantiaLida };
      }
    }
  } catch {
    /* mantém o neutro */
  }
  if (foraDoFecho) return null;

  // Achado da Pista 3 (#4593): o painel de fechamento só existe depois do aceite. Sem proposta, o 1.º pagamento mostrado
  // usa o aluguel e a limpeza de preparo da cópia do aceite (0390/0395), não os do anúncio do dia; sem cópia, os do
  // anúncio, como antes. Fora do try: uma falha desta leitura lança (error.tsx), nunca mostra o anúncio do dia.
  const copiaDoAceite = !proposta && adminPre ? await copiaParaOFecho(adminPre, lead.id as string) : null;
  const imovelDoPainel = copiaDoAceite ? imovelDoFecho(property, copiaDoAceite) : property;

  const planoId = (taxaLead?.acceptedPlan ?? "free") as PlanoId;
  // Comissão CONGELADA no aceite; retrocompatível se o snapshot faltar.
  // E1141 (guarda 2): a da proposta desta estadia; sem ela, a do aceite, como antes.
  const taxaDoFecho = taxaDaEstadia(taxaDaProposta, taxaLead?.acceptedCommissionRate);
  const comissaoRate =
    typeof taxaDoFecho === "number"
      ? taxaDoFecho
      : COMISSAO_POR_PLANO[planoId] ?? COMISSAO_POR_PLANO.free;

  return {
    leadId: lead.id as string,
    property: imovelDoPainel,
    valoresDoFecho: valoresDoFecho({ comProposta: !!proposta, copia: copiaDoAceite }),
    conversaUrl: urlDaConversa(conversationId(lead.tenant_id as string, user.id, lead.property_id as string | null)),
    tenantName,
    planoId,
    planoNome: planoPorId(planoId)?.nome ?? "Gratuito",
    comissaoRate,
    acceptedAt: (lead.accepted_at as string) ?? null,
    contractNumber: numeroContrato(lead.id as string, (lead.accepted_at as string) ?? null),
    documentoPendente,
    inicioSugerido: inicioSugerido(proposta?.dataEntrada ?? inicioDesejado, hojeBR()),
    proposta,
    ocupantesSugerido,
    mesesSugerido,
    diasSugerido,
    identidadeInquilino,
    identidadePropria,
    contratoExistente,
    propostaDaUrl: propostaId && proposta ? proposta.id : null,
  };
}
