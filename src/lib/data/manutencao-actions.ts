"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  camposTransicao,
  descricaoEvento,
  linhaParaOrdem,
  proximosStatus,
  COLUNAS_VIGENCIA,
  contratoPermiteManutencao,
  STATUS_CONTRATO_COM_MANUTENCAO,
  validarMensagem,
  type EventoOrdem,
  type LinhaOrdem,
  type PapelOrdem,
} from "@/lib/manutencao-solicitacoes";
import type { ServiceOrder, SOStatus } from "@/lib/service-orders";
import { consumirLimite } from "@/lib/limites";
import { guardContactInfo } from "@/lib/messages/contact-guard";
import { notify } from "@/lib/notifications";
import { corpoManutencao, paraNotify, type FatoManutencao } from "@/lib/notifications/corpo-e267-residual";
import { camposReabertura, moradorPodeResponder, reclassificar, type OrdemSolucao } from "@/lib/manutencao-solucao";
import { ehAdmin } from "@/lib/data/admin-guard";
import { avisarPrazoManutencao } from "@/lib/manutencao-avisos";
import { recusaObservador } from "@/lib/qa/observador";
import { prazoPassado } from "@/lib/chamados-estadia/prazos";
import { autorDaMensagem, equipeNoChamado, podeEncerrar, textoDoEncerramento, validarMotivoEncerrar, type AutorDaMensagem } from "@/lib/chamados-estadia/resolucao";
import { HREF_CHAMADOS } from "@/lib/chamados-estadia/regras";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ContratoManutencao {
  id: string;
  titulo: string;
}

export interface MinhasSolicitacoes {
  /** null = sem sessão ou sem banco (demonstração): a tela usa os exemplos. */
  comoInquilino: ServiceOrder[];
  comoDono: ServiceOrder[];
  contratos: ContratoManutencao[];
}

/**
 * Chamados REAIS da pessoa: os que ela abriu (inquilino) e os dos seus imóveis
 * (dono). A leitura passa pelo RLS (service_orders: só as partes). Contratos
 * ativos = onde a manutenção pode ser pedida.
 */
export async function minhasSolicitacoes(): Promise<MinhasSolicitacoes | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const consulta = (colunas: string) =>
    supabase.from("service_orders").select(colunas).or(`tenant_id.eq.${user.id},owner_id.eq.${user.id}`).order("opened_at", { ascending: false }).limit(200);
  // Prompt 59: colunas do prazo de solução (sem a 0210 ainda, cai nas antigas).
  const nova = await consulta(COLUNAS_ORDEM);
  const leitura = nova.error ? await consulta(COLUNAS_ORDEM_ANTIGAS) : nova;
  // Achado 43: leitura que falha LANÇA — a tela mostra "Não foi possível carregar" com "Tentar de novo", e não
  // "Nenhuma solicitação ainda" (nem some o botão de pedir manutenção por falta dos contratos).
  if (leitura.error) throw new Error(`[manutencao] solicitações: ${leitura.error.message}`);
  const linhas = leitura.data;
  const todas = (linhas ?? []) as unknown as (LinhaOrdem & { tenant_id: string; owner_id: string })[];

  // Nome do inquilino só para o dono daquele imóvel (o contrato ativo já foi aceito).
  const nomes = new Map<string, string>();
  const idsInquilino = [...new Set(todas.filter((l) => l.owner_id === user.id && l.tenant_id !== user.id).map((l) => l.tenant_id))];
  const admin = createAdminClient();
  if (admin && idsInquilino.length) {
    const { data: perfis } = await admin.from("profiles").select("id, full_name").in("id", idsInquilino);
    for (const p of perfis ?? []) if (p.full_name) nomes.set(p.id as string, p.full_name as string);
  }

  // Prompt 59: quando o dono foi avisado de que a solução venceu (o morador vê "o proprietário foi avisado em …").
  const avisado = new Map<string, string>();
  const idsMorador = todas.filter((l) => l.tenant_id === user.id && l.status !== "resolvido").map((l) => l.id);
  if (idsMorador.length) {
    const { data: avs } = await supabase.from("service_order_eventos").select("service_order_id, criado_em").eq("tipo", "aviso").eq("status_para", "vencido").in("service_order_id", idsMorador);
    for (const a of (avs ?? []) as { service_order_id: string; criado_em: string }[]) avisado.set(a.service_order_id, a.criado_em);
  }
  const comoInquilino = todas.filter((l) => l.tenant_id === user.id).map((l) => ({ ...linhaParaOrdem(l), avisadoVencidoEm: avisado.get(l.id) }));
  const comoDono = todas
    .filter((l) => l.owner_id === user.id)
    .map((l) => linhaParaOrdem({ ...l, tenant_name: nomes.get(l.tenant_id) ?? null }));

  let contratos: ContratoManutencao[] = [];
  if (admin) {
    const { data: cts, error: erroContratos } = await admin
      .from("contratos")
      .select(`id, ${COLUNAS_VIGENCIA}, properties(title)`)
      .eq("tenant_id", user.id)
      .in("status", [...STATUS_CONTRATO_COM_MANUTENCAO])
      .limit(20);
    if (erroContratos) throw new Error(`[manutencao] contratos: ${erroContratos.message}`);
    contratos = (cts ?? []).filter((c) => contratoPermiteManutencao(c)).map((c) => ({ id: c.id as string, titulo: (c.properties as unknown as { title?: string } | null)?.title?.trim() || "Meu imóvel" }));
  }
  return { comoInquilino, comoDono, contratos };
}

const COLUNAS_ORDEM_ANTIGAS = "id, category, priority, description, status, opened_at, first_response_at, resolved_at, tenant_id, owner_id, properties(title)";
/** Prompt 59: + imóvel/cidade (botão do parceiro) e o prazo de solução (0210). */
const COLUNAS_ORDEM =
  "id, category, priority, description, status, opened_at, first_response_at, resolved_at, tenant_id, owner_id, property_id, provisoria_em, solucao_marcada_em, solucao_confirmada_em, reaberta_em, prioridade_original, reclassificacao_pedida_em, properties(title, address, city)";

type Sessao = { supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>; uid: string };

async function sessao(): Promise<Sessao | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { supabase, uid: user.id } : null;
}

type OrdemDaParte = LinhaOrdem & { tenant_id: string; owner_id: string };

/** A ordem, lida PELO RLS (só as partes enxergam) + o lado de quem pede. */
async function ordemDaParte(s: Sessao, id: string): Promise<{ ordem: OrdemDaParte; papel: PapelOrdem } | null> {
  const nova = await s.supabase.from("service_orders").select(COLUNAS_ORDEM).eq("id", id).maybeSingle();
  const data = nova.error ? (await s.supabase.from("service_orders").select(COLUNAS_ORDEM_ANTIGAS).eq("id", id).maybeSingle()).data : nova.data;
  const ordem = data as unknown as OrdemDaParte | null;
  if (!ordem) return null;
  if (ordem.owner_id === s.uid) return { ordem, papel: "proprietario" };
  if (ordem.tenant_id === s.uid) return { ordem, papel: "inquilino" };
  return null;
}

/**
 * Avisa a OUTRA parte (e-mail se ligado — sem preferência salva = ligado — e push). Nunca lança.
 * E267: o e-mail nomeia o imóvel, a manutenção (categoria e abertura) e o fato (nova situação, mensagem, solução).
 */
async function avisarOutraParte(ordem: OrdemDaParte, papel: PapelOrdem, evento: "manutencao_atualizada" | "manutencao_mensagem", fato: FatoManutencao) {
  const admin = createAdminClient();
  if (!admin) return;
  const destino = papel === "proprietario" ? ordem.tenant_id : ordem.owner_id;
  const { data: p } = await admin.from("profiles").select("email, full_name").eq("id", destino).maybeSingle();
  await notify({
    event: evento,
    email: (p?.email as string | null) ?? undefined,
    name: (p?.full_name as string) ?? undefined,
    userId: destino,
    pushUrl: "/dashboard/solicitacoes",
    imovelId: ordem.property_id,
    ...paraNotify(corpoManutencao(dadosDoEmail(ordem, papel), fato)),
  }).catch(() => null);
}

/** Os fatos da ordem para o e-mail (E267): imóvel (título · bairro, cidade), categoria, abertura e quem agiu. */
function dadosDoEmail(ordem: OrdemDaParte, papel: PapelOrdem) {
  const im = (ordem as unknown as { properties?: { title?: string | null; address?: string | null; city?: string | null } | null }).properties;
  const o = ordem as unknown as { category?: string | null; opened_at?: string | null };
  return {
    imovel: im ? { id: (ordem as unknown as { property_id?: string | null }).property_id ?? null, titulo: im.title, bairro: im.address, cidade: im.city } : null,
    categoria: o.category ?? null,
    abertaEm: o.opened_at ?? null,
    quem: papel === "proprietario" ? ("proprietario" as const) : ("morador" as const),
  };
}

export interface MensagemOrdem {
  id: string;
  /** E1470 F3: "equipe" quando quem escreveu não é parte (a equipe da Viva dentro do chamado). */
  autor: AutorDaMensagem;
  texto: string;
  criadoEm: string;
}

export interface DetalheOrdem {
  papel: PapelOrdem;
  acoes: SOStatus[];
  eventos: EventoOrdem[];
  mensagens: MensagemOrdem[];
  /** E1470 F3: a equipe da Viva está no chamado (pedida, prazo passado ou já escreveu). */
  equipeNoChamado?: boolean;
}

/** Histórico (data/hora de cada mudança) e mensagens da ordem — só para as partes. */
export async function detalheSolicitacao(id: string): Promise<{ ok: true; detalhe: DetalheOrdem } | { ok: false; error: string }> {
  if (!UUID_RE.test(id ?? "")) return { ok: false, error: "Solicitação inválida." };
  const s = await sessao();
  if (!s) return { ok: false, error: "Sessão expirada. Entre de novo." };
  const alvo = await ordemDaParte(s, id);
  if (!alvo) return { ok: false, error: "Solicitação não encontrada." };
  const [{ data: evs }, { data: msgs }] = await Promise.all([
    s.supabase.from("service_order_eventos").select("tipo, papel, status_para, criado_em").eq("service_order_id", id).order("criado_em").limit(100),
    s.supabase.from("service_order_messages").select("id, sender_id, body, created_at").eq("service_order_id", id).order("created_at").limit(200),
  ]);
  const eventos: EventoOrdem[] = (evs ?? []).map((e) => ({
    tipo: e.tipo === "aberto" ? "aberto" : e.tipo === "ajuda_pedida" ? "ajuda" : "status",
    papel: (["inquilino", "proprietario"].includes(e.papel as string) ? e.papel : "sistema") as EventoOrdem["papel"],
    statusPara: (e.status_para as string | null) ?? null,
    criadoEm: e.criado_em as string,
  }));
  // Nenhum nome nem id de quem escreveu: só "você", o lado (inquilino/proprietário) ou a equipe (E1470 F3).
  const lados = { uid: s.uid, ownerId: alvo.ordem.owner_id, tenantId: alvo.ordem.tenant_id };
  const mensagens: MensagemOrdem[] = (msgs ?? []).map((m) => ({
    id: m.id as string,
    autor: autorDaMensagem(m.sender_id as string, lados),
    texto: m.body as string,
    criadoEm: m.created_at as string,
  }));
  const o = alvo.ordem as unknown as { priority: "baixa" | "media" | "urgente"; opened_at: string; status: string; first_response_at: string | null };
  const naEquipe = equipeNoChamado({
    ajudaPedidaPor: (evs ?? []).filter((e) => e.tipo === "ajuda_pedida").map((e) => e.papel as "inquilino" | "proprietario"),
    prazoPassado: prazoPassado({ priority: o.priority, openedAt: o.opened_at, status: o.status, firstResponseAt: o.first_response_at }, new Date()),
    equipeEscreveu: mensagens.some((m) => m.autor === "equipe"),
  });
  return { ok: true, detalhe: { papel: alvo.papel, acoes: proximosStatus(alvo.ordem.status as SOStatus, alvo.papel), eventos, mensagens, equipeNoChamado: naEquipe } };
}

/**
 * Muda o status (critério 4). Proprietário: Aberta → Em atendimento → Resolvida,
 * gravado pelo RLS ("proprietário atualiza status"). Inquilino: só "Resolvida",
 * gravado pelo servidor depois de conferir que a ordem é dele. Todo passo entra
 * no histórico com data/hora e a outra parte é avisada.
 */
export async function mudarStatusSolicitacao(
  id: string,
  novo: SOStatus
): Promise<{ ok: true; ordem: ServiceOrder } | { ok: false; error: string }> {
  if (!UUID_RE.test(id ?? "")) return { ok: false, error: "Solicitação inválida." };
  if (!["em_andamento", "resolvido"].includes(novo)) return { ok: false, error: "Status inválido." };
  const s = await sessao();
  if (!s) return { ok: false, error: "Sessão expirada. Entre de novo." };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "Indisponível no momento." };
  const alvo = await ordemDaParte(s, id);
  if (!alvo) return { ok: false, error: "Solicitação não encontrada." };
  const { ordem, papel } = alvo;
  const atual = ordem.status as SOStatus;
  const campos = camposTransicao(atual, novo, papel, ordem.first_response_at, new Date());
  if (!campos) return { ok: false, error: atual === "resolvido" ? "Esta solicitação já foi resolvida." : "Esta mudança não é permitida." };

  // `.eq("status", atual)`: se a outra parte mudou no meio-tempo, nada é gravado.
  const { data: nova, error } =
    papel === "proprietario"
      ? await s.supabase.from("service_orders").update(campos).eq("id", id).eq("owner_id", s.uid).eq("status", atual).select(COLUNAS_ORDEM).maybeSingle()
      : await admin.from("service_orders").update(campos).eq("id", id).eq("tenant_id", s.uid).eq("status", atual).select(COLUNAS_ORDEM).maybeSingle();
  if (error || !nova) {
    if (error) console.error("[mudarStatusSolicitacao]", error.code, error.message);
    return { ok: false, error: "Não foi possível atualizar agora. Recarregue e tente de novo." };
  }
  const { error: eHist } = await admin
    .from("service_order_eventos")
    .insert({ service_order_id: id, ator_id: s.uid, papel, tipo: "status", status_de: atual, status_para: novo });
  if (eHist) console.error("[mudarStatusSolicitacao] histórico", eHist.code);
  await avisarOutraParte(ordem, papel, "manutencao_atualizada", { tipo: "status", para: novo });
  revalidatePath("/dashboard/solicitacoes");
  return { ok: true, ordem: linhaParaOrdem(nova as unknown as LinhaOrdem) };
}

/** Réplica dentro da ordem (critério 4): qualquer das partes escreve; a outra é avisada. */
export async function responderSolicitacao(id: string, texto: string): Promise<{ ok: true; mensagem: MensagemOrdem } | { ok: false; error: string }> {
  if (!UUID_RE.test(id ?? "")) return { ok: false, error: "Solicitação inválida." };
  const v = validarMensagem(texto);
  if (!v.ok) return { ok: false, error: v.erro };
  const s = await sessao();
  if (!s) return { ok: false, error: "Sessão expirada. Entre de novo." };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "Indisponível no momento." };
  const alvo = await ordemDaParte(s, id);
  if (!alvo) return { ok: false, error: "Solicitação não encontrada." };
  if (!(await consumirLimite(`manutencao-msg:${s.uid}`, 30, 3600))) return { ok: false, error: "Muitas mensagens em pouco tempo. Tente de novo mais tarde." };

  const body = guardContactInfo(v.texto).text;
  const { data: m, error } = await admin
    .from("service_order_messages")
    .insert({ service_order_id: id, sender_id: s.uid, body })
    .select("id, created_at")
    .single();
  if (error || !m) {
    console.error("[responderSolicitacao]", error?.code, error?.message);
    return { ok: false, error: "Não foi possível enviar agora. Tente de novo." };
  }
  // A primeira mensagem do proprietário conta como a primeira resposta (prazo cumprido).
  if (alvo.papel === "proprietario" && !alvo.ordem.first_response_at) {
    await admin.from("service_orders").update({ first_response_at: m.created_at }).eq("id", id).is("first_response_at", null);
  }
  await avisarOutraParte(alvo.ordem, alvo.papel, "manutencao_mensagem", { tipo: "mensagem" });
  revalidatePath("/dashboard/solicitacoes");
  return { ok: true, mensagem: { id: m.id as string, autor: "voce", texto: body, criadoEm: m.created_at as string } };
}

export interface AvisoRecente {
  id: string;
  ordemId: string;
  imovel: string;
  texto: string;
  criadoEm: string;
}

/** /dashboard/notificacoes: últimas atualizações das ordens da pessoa (histórico + mensagens da outra parte). */
/** Auditoria de erros e estados vazios, achado nº 13: `falhou` quando a leitura das ordens não veio — a tela diz que não
 * carregou, em vez de "nenhuma atualização" e "0 em aberto". */
export async function avisosRecentes(): Promise<{ abertas: number; avisos: AvisoRecente[]; falhou?: boolean } | null> {
  const s = await sessao();
  if (!s) return null;
  const { data: ordens, error: erroOrdens } = await s.supabase
    .from("service_orders")
    .select("id, status, tenant_id, owner_id, properties(title)")
    .or(`tenant_id.eq.${s.uid},owner_id.eq.${s.uid}`)
    .order("opened_at", { ascending: false })
    .limit(50);
  if (erroOrdens) return { abertas: 0, avisos: [], falhou: true };
  const lista = (ordens ?? []) as unknown as { id: string; status: string; properties: { title?: string } | null }[];
  if (!lista.length) return { abertas: 0, avisos: [] };
  const ids = lista.map((o) => o.id);
  const titulo = new Map(lista.map((o) => [o.id, o.properties?.title?.trim() || "Imóvel"]));
  const [{ data: evs }, { data: msgs }] = await Promise.all([
    s.supabase.from("service_order_eventos").select("id, service_order_id, tipo, papel, status_para, ator_id, criado_em").in("service_order_id", ids).order("criado_em", { ascending: false }).limit(30),
    s.supabase.from("service_order_messages").select("id, service_order_id, sender_id, created_at").in("service_order_id", ids).neq("sender_id", s.uid).order("created_at", { ascending: false }).limit(30),
  ]);
  const avisos: AvisoRecente[] = [
    ...(evs ?? []).map((e) => ({
      id: `e-${e.id}`,
      ordemId: e.service_order_id as string,
      imovel: titulo.get(e.service_order_id as string) ?? "Imóvel",
      texto: descricaoEvento({
        tipo: e.tipo === "aberto" ? "aberto" : e.tipo === "ajuda_pedida" ? "ajuda" : "status",
        papel: (["inquilino", "proprietario"].includes(e.papel as string) ? e.papel : "sistema") as EventoOrdem["papel"],
        statusPara: (e.status_para as string | null) ?? null,
        criadoEm: e.criado_em as string,
      }),
      criadoEm: e.criado_em as string,
    })),
    ...(msgs ?? []).map((m) => ({
      id: `m-${m.id}`,
      ordemId: m.service_order_id as string,
      imovel: titulo.get(m.service_order_id as string) ?? "Imóvel",
      texto: "Nova mensagem na ordem de manutenção",
      criadoEm: m.created_at as string,
    })),
  ]
    .sort((a, b) => +new Date(b.criadoEm) - +new Date(a.criadoEm))
    .slice(0, 20);
  return { abertas: lista.filter((o) => o.status !== "resolvido").length, avisos };
}

// ── Prompt 59: prazo de solução ────────────────────────────────────────────────────────────────────────────────────
type ResultadoOrdem = { ok: true; ordem: ServiceOrder; mensagem?: string } | { ok: false; error: string };

const paraSolucao = (o: OrdemDaParte): OrdemSolucao => ({
  priority: o.priority as OrdemSolucao["priority"],
  openedAt: o.opened_at,
  provisoriaEm: o.provisoria_em,
  solucaoMarcadaEm: o.solucao_marcada_em,
  resolvedAt: o.resolved_at,
  solucaoConfirmadaEm: o.solucao_confirmada_em,
  reabertaEm: o.reaberta_em,
  status: o.status,
});

async function historico(id: string, ator: string, papel: PapelOrdem | "admin" | "sistema", tipo: string, statusPara: string | null = null) {
  const admin = createAdminClient();
  if (!admin) return;
  const { error } = await admin.from("service_order_eventos").insert({ service_order_id: id, ator_id: ator, papel, tipo, status_para: statusPara });
  if (error) console.error("[manutencao] histórico", tipo, error.code);
}

/** Urgente: o dono marca "solução provisória aplicada" (conta o prazo de 24 h). Hora de agora (o banco recusa outra). */
export async function marcarSolucaoProvisoria(id: string): Promise<ResultadoOrdem> {
  if (!UUID_RE.test(id ?? "")) return { ok: false, error: "Solicitação inválida." };
  const s = await sessao();
  if (!s) return { ok: false, error: "Sessão expirada. Entre de novo." };
  const alvo = await ordemDaParte(s, id);
  if (!alvo || alvo.papel !== "proprietario") return { ok: false, error: "Só o proprietário marca a solução provisória." };
  const o = alvo.ordem;
  if (o.priority !== "urgente") return { ok: false, error: "Solução provisória é só para urgências." };
  if (o.status === "resolvido") return { ok: false, error: "Esta solicitação já foi resolvida." };
  if (o.provisoria_em) return { ok: false, error: "A solução provisória já foi marcada." };
  const agora = new Date().toISOString();
  const campos: Record<string, string> = { provisoria_em: agora, ...(o.first_response_at ? {} : { first_response_at: agora }), ...(o.status === "aberto" ? { status: "em_andamento" } : {}) };
  const { data: nova, error } = await s.supabase.from("service_orders").update(campos).eq("id", id).eq("owner_id", s.uid).is("provisoria_em", null).select(COLUNAS_ORDEM).maybeSingle();
  if (error || !nova) return { ok: false, error: "Não foi possível atualizar agora. Recarregue e tente de novo." };
  await historico(id, s.uid, "proprietario", "provisoria");
  await avisarOutraParte(o, "proprietario", "manutencao_atualizada", { tipo: "provisoria" });
  revalidatePath("/dashboard/solicitacoes");
  return { ok: true, ordem: linhaParaOrdem(nova as unknown as LinhaOrdem), mensagem: "Solução provisória registrada." };
}

/** O morador confirma ou reabre em até 7 dias depois do "resolvido" do dono. Reaberta, o prazo original continua. */
export async function responderSolucaoMorador(id: string, acao: "confirmar" | "reabrir"): Promise<ResultadoOrdem> {
  if (!UUID_RE.test(id ?? "")) return { ok: false, error: "Solicitação inválida." };
  if (acao !== "confirmar" && acao !== "reabrir") return { ok: false, error: "Ação inválida." };
  const s = await sessao();
  const admin = createAdminClient();
  if (!s || !admin) return { ok: false, error: "Sessão expirada. Entre de novo." };
  const alvo = await ordemDaParte(s, id);
  if (!alvo || alvo.papel !== "inquilino") return { ok: false, error: "Só o morador confirma ou reabre." };
  const agora = new Date();
  if (!moradorPodeResponder(paraSolucao(alvo.ordem), agora)) return { ok: false, error: "O prazo de 7 dias para confirmar ou reabrir já passou." };
  const campos = acao === "confirmar" ? { solucao_confirmada_em: agora.toISOString() } : camposReabertura(agora);
  const { data: nova, error } = await admin.from("service_orders").update(campos).eq("id", id).eq("tenant_id", s.uid).eq("status", "resolvido").select(COLUNAS_ORDEM).maybeSingle();
  if (error || !nova) return { ok: false, error: "Não foi possível atualizar agora. Recarregue e tente de novo." };
  await historico(id, s.uid, "inquilino", acao === "confirmar" ? "confirmada" : "reaberta", acao === "reabrir" ? "em_andamento" : null);
  if (acao === "reabrir") await avisarPrazoManutencao(admin, id, "reaberta").catch(() => null);
  else await avisarOutraParte(alvo.ordem, "inquilino", "manutencao_atualizada", { tipo: "confirmada" });
  revalidatePath("/dashboard/solicitacoes");
  return { ok: true, ordem: linhaParaOrdem(nova as unknown as LinhaOrdem), mensagem: acao === "confirmar" ? "Solução confirmada." : "Ordem reaberta. O prazo original continua valendo." };
}

/**
 * E1470 F3: quem abriu (a moradora) encerra o próprio chamado ainda aberto, com motivo. O motivo fica na conversa (as
 * duas partes e a equipe leem), o histórico regista "Encerrado", o chamado da Central fecha junto e o proprietário é avisado.
 */
export async function encerrarChamado(id: string, motivo: string): Promise<ResultadoOrdem> {
  if (!UUID_RE.test(id ?? "")) return { ok: false, error: "Solicitação inválida." };
  const m = validarMotivoEncerrar(motivo);
  if (!m.ok) return { ok: false, error: m.erro };
  const s = await sessao();
  const admin = createAdminClient();
  if (!s || !admin) return { ok: false, error: "Sessão expirada. Entre de novo." };
  const alvo = await ordemDaParte(s, id);
  if (!alvo) return { ok: false, error: "Solicitação não encontrada." };
  if (alvo.papel !== "inquilino") return { ok: false, error: "Só quem abriu o chamado pode encerrá-lo." };
  if (!podeEncerrar({ status: alvo.ordem.status as string }, alvo.papel)) return { ok: false, error: "Este chamado já está fechado." };
  const { data: nova, error } = await admin
    .from("service_orders")
    .update({ status: "encerrado" })
    .eq("id", id)
    .eq("tenant_id", s.uid)
    .not("status", "in", "(resolvido,encerrado)")
    .select(`${COLUNAS_ORDEM}, contrato_id`)
    .maybeSingle();
  if (error || !nova) return { ok: false, error: "Não foi possível encerrar agora. Recarregue e tente de novo." };
  await admin.from("service_order_messages").insert({ service_order_id: id, sender_id: s.uid, body: textoDoEncerramento(m.motivo) });
  await historico(id, s.uid, "inquilino", "status", "encerrado");
  const agora = new Date().toISOString();
  const { data: ch } = await admin.from("chamados").select("id, status").eq("service_order_id", id).maybeSingle();
  if (ch) {
    await admin.from("chamados").update({ status: "encerrado", encerrado_em: agora, atualizado_em: agora }).eq("id", ch.id);
    await admin.from("chamado_eventos").insert({ chamado_id: ch.id, ator_tipo: "usuario", ator_id: s.uid, acao: "encerrado_pela_parte", de: ch.status as string, para: "encerrado", detalhe: m.motivo });
  }
  await avisarOutraParte(alvo.ordem, "inquilino", "manutencao_atualizada", { tipo: "status", para: "encerrado" });
  const contratoId = (nova as unknown as { contrato_id?: string | null }).contrato_id;
  if (contratoId) revalidatePath(HREF_CHAMADOS(contratoId));
  revalidatePath("/dashboard/solicitacoes");
  return { ok: true, ordem: linhaParaOrdem(nova as unknown as LinhaOrdem), mensagem: "Chamado encerrado." };
}

/** O dono PEDE a reclassificação (com motivo); quem aplica é o atendimento da Viva. */
export async function pedirReclassificacao(id: string, motivo: string): Promise<ResultadoOrdem> {
  if (!UUID_RE.test(id ?? "")) return { ok: false, error: "Solicitação inválida." };
  const m = validarMensagem(motivo);
  if (!m.ok) return { ok: false, error: "Conte por que a prioridade deve mudar." };
  const s = await sessao();
  const admin = createAdminClient();
  if (!s || !admin) return { ok: false, error: "Sessão expirada. Entre de novo." };
  const alvo = await ordemDaParte(s, id);
  if (!alvo || alvo.papel !== "proprietario") return { ok: false, error: "Só o proprietário pede a reclassificação." };
  if (alvo.ordem.reclassificacao_pedida_em) return { ok: false, error: "O pedido de reclassificação já foi enviado." };
  const agora = new Date().toISOString();
  const { data: nova, error } = await admin.from("service_orders").update({ reclassificacao_pedida_em: agora }).eq("id", id).eq("owner_id", s.uid).select(COLUNAS_ORDEM).maybeSingle();
  if (error || !nova) return { ok: false, error: "Não foi possível enviar agora. Tente de novo." };
  // O motivo fica nas mensagens da ordem (as duas partes e a equipe leem).
  await admin.from("service_order_messages").insert({ service_order_id: id, sender_id: s.uid, body: guardContactInfo(`Pedido de reclassificação da prioridade: ${m.texto}`).text });
  await historico(id, s.uid, "proprietario", "pedido_reclassificacao");
  revalidatePath("/dashboard/solicitacoes");
  revalidatePath("/admin/solicitacoes");
  return { ok: true, ordem: linhaParaOrdem(nova as unknown as LinhaOrdem), mensagem: "Pedido enviado. O atendimento da Viva decide." };
}

/** Atendimento da Viva (admin com 2 etapas) reclassifica, com motivo. Prazos recalculados da abertura. */
export async function reclassificarOrdem(id: string, nova: string, motivo: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!UUID_RE.test(id ?? "")) return { ok: false, error: "Solicitação inválida." };
  const s = await sessao();
  const admin = createAdminClient();
  if (!s || !admin) return { ok: false, error: "Sessão expirada. Entre de novo." };
  const souAdmin = await ehAdmin(s.supabase, s.uid);
  if (souAdmin) {
    const recusaQa = await recusaObservador(s.uid);
    if (recusaQa) return { ok: false, error: recusaQa };
  }
  const { data: o } = await admin.from("service_orders").select("priority, prioridade_original, owner_id").eq("id", id).maybeSingle();
  if (!o) return { ok: false, error: "Solicitação não encontrada." };
  const papel = souAdmin ? "admin_aal2" : o.owner_id === s.uid ? "proprietario" : "inquilino";
  const r = reclassificar({ priority: o.priority as OrdemSolucao["priority"], prioridadeOriginal: (o.prioridade_original as OrdemSolucao["priority"] | null) ?? null }, nova, motivo, papel, s.uid, new Date());
  if (!r.ok) return { ok: false, error: r.erro };
  const { error } = await admin.from("service_orders").update(r.campos).eq("id", id).eq("priority", o.priority);
  if (error) return { ok: false, error: "Não foi possível reclassificar agora." };
  await historico(id, s.uid, "admin", "reclassificada", nova);
  revalidatePath("/admin/solicitacoes");
  revalidatePath("/dashboard/solicitacoes");
  return { ok: true };
}
