import "server-only";
import { createClient } from "@/lib/supabase/server";
import { usuarioDaLeitura } from "@/lib/supabase/usuario-da-leitura";
import { createAdminClient } from "@/lib/supabase/admin";
import { COLUNAS_ESTADO_CONTRATO } from "@/lib/contrato-estado";
import { ehStatusVisita } from "@/lib/visitas-video";
import { linhaParaOrdem, type LinhaOrdem } from "@/lib/manutencao-solicitacoes";
import type {
  CandidaturaParaDecisao,
  ConfortoPrazoParaDecisao,
  ContratoParaDecisao,
  ManutencaoParaDecisao,
  PendenciaParaDecisao,
  DadosDecisoes,
  OfertaPedidoParaDecisao,
  PedidosCompativeisParaDecisao,
  PortaDoPedidoParaDecisao,
  VisitaParaDecisao,
} from "@/lib/painel/decisoes";
import { itensFaltantes } from "@/lib/conforto/regras";
import { CHAVE_RUIDO_CONFERENCIA, ehChaveNivel } from "@/config/niveis";
import { entradaDoNivel } from "@/lib/niveis/servidor";
import { quedaPorPendencia } from "@/lib/niveis/exibicao";
import { pedidosNovosCompativeis } from "@/lib/data/pedidos-actions";
import { situacaoDoInquilino } from "@/lib/data/pedidos-compat";
import { lerChaveSms } from "@/lib/data/chave-sms";

/**
 * Dados das decisões da Visão geral (Prompt 42, item 1) que a página ainda não lia — numa sessão só, em paralelo, só
 * colunas de estado (sem contato, sem valores além do que a tela já mostra). As REGRAS ficam nas funções puras de
 * lib/painel/decisoes.ts (que usam as fontes únicas: estado do contrato, visitas, prazo da manutenção). Propostas,
 * estadias e o rascunho a página já busca (listarPropostas, estadiasDaHome, getLatestDraft) e passa direto.
 * Best-effort: sem sessão ou erro → listas vazias (nenhuma decisão inventada).
 */
export interface DadosDecisoesDoServidor {
  contratosDono: ContratoParaDecisao[];
  contratosMorador: ContratoParaDecisao[];
  visitasDono: VisitaParaDecisao[];
  visitasMorador: VisitaParaDecisao[];
  manutencoes: ManutencaoParaDecisao[];
  candidaturas: CandidaturaParaDecisao[];
  // Prompt 59
  confortoPrazos: ConfortoPrazoParaDecisao[];
  pendenciasDono: PendenciaParaDecisao[];
  pendenciasMorador: PendenciaParaDecisao[];
  fotosNivelRecusadas: NonNullable<DadosDecisoes["fotosNivelRecusadas"]>;
  quedasNivel: NonNullable<DadosDecisoes["quedasNivel"]>;
  /** E1391 (D1): a regra do sino do dono (pedidosNovosCompativeis). */
  pedidosCompativeis: PedidosCompativeisParaDecisao;
  /** E1391 (D2): as ofertas recebidas nos pedidos do morador. */
  ofertasPedido: OfertaPedidoParaDecisao[];
  /** E1501: a porta do pedido de moradia ativo do morador (null: sem pedido no ar ou sem servidor). */
  portaDoPedido: PortaDoPedidoParaDecisao | null;
}

export const VAZIO: DadosDecisoesDoServidor = {
  contratosDono: [], contratosMorador: [], visitasDono: [], visitasMorador: [], manutencoes: [], candidaturas: [],
  confortoPrazos: [], pendenciasDono: [], pendenciasMorador: [], fotosNivelRecusadas: [], quedasNivel: [],
  pedidosCompativeis: { total: 0, recentes: [] }, ofertasPedido: [], portaDoPedido: null,
};

type LinhaPendencia = { id: string; contrato_id: string; chave: string; status: string; prazo_ate: string; corrigida_em: string | null; confirmada_em: string | null; properties: Titulo };
const pendencia = (l: LinhaPendencia): PendenciaParaDecisao => ({
  id: l.id,
  contratoId: l.contrato_id,
  imovel: titulo(l.properties),
  chave: l.chave,
  status: l.status,
  prazoAte: l.prazo_ate,
  corrigidaEm: l.corrigida_em,
  confirmadaEm: l.confirmada_em,
});
const COLUNAS_PENDENCIA = "id, property_id, contrato_id, chave, status, prazo_ate, corrigida_em, confirmada_em, properties(title)";

type Titulo = { title?: string | null } | null;
const titulo = (t: unknown) => ((t as Titulo)?.title ?? "").trim();

type LinhaContrato = { id: string; properties: Titulo } & Record<string, unknown>;
function contrato(l: LinhaContrato): ContratoParaDecisao {
  return {
    id: String(l.id),
    imovel: titulo(l.properties),
    status: (l.status as string | null) ?? null,
    assinado_proprietario_em: (l.assinado_proprietario_em as string | null) ?? null,
    assinado_inquilino_em: (l.assinado_inquilino_em as string | null) ?? null,
    pagamentos_bloco: (l.pagamentos_bloco as ContratoParaDecisao["pagamentos_bloco"]) ?? null,
  };
}

type LinhaVisita = { id: string; status: string; modalidade: string | null; horarios: string[] | null; horario_proposto: string | null; property: Titulo };
function visita(l: LinhaVisita): VisitaParaDecisao | null {
  if (!ehStatusVisita(l.status)) return null;
  return {
    id: l.id,
    imovel: titulo(l.property),
    status: l.status,
    modalidade: l.modalidade === "presencial" ? "presencial" : "video",
    horarios: l.horarios ?? [],
    horarioProposto: l.horario_proposto,
  };
}

const COLUNAS_VISITA = "id, status, modalidade, horarios, horario_proposto, property:properties!visitas_video_property_id_fkey ( title )";

/**
 * Com `exigir`, a falha de leitura LANÇA (a tela avisa em vez de dizer "0 decisões"); sem ele, devolve VAZIO como antes.
 */
export async function dadosDasDecisoes(opcoes: { exigir?: boolean } = {}): Promise<DadosDecisoesDoServidor> {
  try {
    const supabase = await createClient();
    if (!supabase) return VAZIO;
    const user = await usuarioDaLeitura(supabase, opcoes);
    if (!user) return VAZIO;
    const admin = createAdminClient();
    const nada = Promise.resolve({ data: [] as unknown[] });

    const [cDono, cMorador, vDono, vMorador, ordens, leads, adequacao, pDono, pMorador, fotosRec, ofertas, pedidosCompativeis, porta] = await Promise.all([
      // Contratos dos imóveis do dono (a RLS deixa as partes lerem) — só os vigentes podem esperar assinatura.
      supabase
        .from("contratos")
        .select(`id, properties!inner(title, owner_id), ${COLUNAS_ESTADO_CONTRATO}`)
        .eq("properties.owner_id", user.id)
        .eq("status", "ativo")
        .limit(50),
      supabase.from("contratos").select(`id, properties(title), ${COLUNAS_ESTADO_CONTRATO}`).eq("tenant_id", user.id).eq("status", "ativo").limit(50),
      supabase.from("visitas_video").select(COLUNAS_VISITA).eq("owner_id", user.id).eq("status", "pedido").limit(50),
      // tenant_id da visita não é legível pela sessão: o servidor filtra pelo id da sessão (como em listMinhasVisitas).
      admin ? admin.from("visitas_video").select(COLUNAS_VISITA).eq("tenant_id", user.id).eq("status", "remarcar").limit(50) : nada,
      supabase
        .from("service_orders")
        .select("id, category, priority, description, status, opened_at, first_response_at, resolved_at, provisoria_em, solucao_marcada_em, properties(title)")
        .eq("owner_id", user.id)
        .neq("status", "resolvido")
        .limit(50),
      supabase
        .from("leads")
        .select("id, property_id, status, property:properties!leads_property_id_fkey ( title )")
        .eq("owner_id", user.id)
        .eq("status", "new")
        .limit(200),
      // Prompt 59 (a RLS mostra ao dono o próprio prazo e as pendências; ao morador, as do contrato dele).
      supabase.from("conforto_adequacao").select("property_id, prazo_ate, pausado_em, properties!inner(title, owner_id)").eq("properties.owner_id", user.id).limit(50),
      supabase.from("conforto_pendencias").select(`${COLUNAS_PENDENCIA}, dono:properties!inner(owner_id)`).eq("dono.owner_id", user.id).eq("status", "aberta").limit(50),
      supabase.from("conforto_pendencias").select(`${COLUNAS_PENDENCIA}, contratos!inner(tenant_id)`).eq("contratos.tenant_id", user.id).eq("status", "corrigida").is("confirmada_em", null).limit(50),
      // Adendo 59.1: fotos de nível recusadas (a RLS mostra ao dono os itens dos próprios imóveis).
      supabase.from("nivel_itens").select("property_id, chave, motivo_recusa, properties!inner(title, owner_id, status)").eq("properties.owner_id", user.id).eq("foto_status", "recusada").eq("declarado", true).limit(50),
      // E1391 (D2): ofertas recebidas nos pedidos do morador (a RLS mostra ao inquilino as respostas dos pedidos dele), os
      // mesmos pedidos de Meus pedidos (todos menos os excluídos).
      supabase
        .from("respostas_pedido")
        .select("id, status, properties(title), pedidos_moradia!inner(inquilino_id, status)")
        .eq("pedidos_moradia.inquilino_id", user.id)
        .neq("pedidos_moradia.status", "excluido")
        .limit(50),
      // E1391 (D1): a regra do sino do dono (avisado, ativo, sem resposta dele, não ignorado).
      pedidosNovosCompativeis({ exigir: opcoes.exigir }),
      // E1501: a porta do pedido ativo, pela mesma fonte de avisarCompativeisDoPedido.
      admin ? portaDoPedidoAtivo(admin, user.id) : Promise.resolve({ porta: null, error: null }),
    ]);
    // Com `exigir`, uma consulta que falhou é erro, não lista vazia.
    if (opcoes.exigir) {
      const falhou = [cDono, cMorador, vDono, vMorador, ordens, leads, adequacao, pDono, pMorador, fotosRec, ofertas, porta].some((r) => !!(r as { error?: unknown } | null)?.error);
      if (falhou) throw new Error("Não foi possível ler as decisões agora.");
    }
    // Declarações dos imóveis com prazo de adequação (consulta à parte: as duas tabelas só se ligam pelo imóvel).
    const idsAdequacao = ((adequacao.data ?? []) as { property_id: string }[]).map((a) => a.property_id);
    const { data: decl } = idsAdequacao.length
      ? await supabase.from("conforto_declaracoes").select("property_id, chave, confirmado, versao_lista").in("property_id", idsAdequacao)
      : { data: [] };
    const declPor = new Map<string, { chave: string; confirmado: boolean; versao_lista?: number | null }[]>();
    for (const d of (decl ?? []) as { property_id: string; chave: string; confirmado: boolean; versao_lista?: number | null }[]) declPor.set(d.property_id, [...(declPor.get(d.property_id) ?? []), d]);
    const crus = (ordens.data ?? []) as unknown as (LinhaOrdem & { provisoria_em?: string | null; solucao_marcada_em?: string | null })[];
    const extrasOrdem = new Map(crus.map((l) => [l.id, l]));
    const quedasNivel = admin ? await quedasDeNivel(admin, (pDono.data ?? []) as unknown as (LinhaPendencia & { property_id: string })[]) : [];

    return {
      quedasNivel,
      pedidosCompativeis,
      portaDoPedido: porta.porta,
      ofertasPedido: ((ofertas.data ?? []) as unknown as { id: string; status: string; properties: Titulo }[]).map((o) => ({
        id: o.id,
        imovel: titulo(o.properties) || null,
        status: o.status,
      })),
      contratosDono: ((cDono.data ?? []) as LinhaContrato[]).map(contrato),
      contratosMorador: ((cMorador.data ?? []) as LinhaContrato[]).map(contrato),
      visitasDono: ((vDono.data ?? []) as unknown as LinhaVisita[]).map(visita).filter((v): v is VisitaParaDecisao => !!v),
      visitasMorador: ((vMorador.data ?? []) as unknown as LinhaVisita[]).map(visita).filter((v): v is VisitaParaDecisao => !!v),
      // A mesma tradução da tela Solicitações (linhaParaOrdem); o prazo sai de prazoDaOrdem na função pura.
      manutencoes: ((ordens.data ?? []) as unknown as LinhaOrdem[]).map(linhaParaOrdem).map((o) => ({
        id: o.id,
        imovel: o.property,
        priority: o.priority,
        status: o.status,
        openedAt: o.openedAt,
        firstResponseAt: o.firstResponseAt ?? null,
        provisoriaEm: extrasOrdem.get(o.id)?.provisoria_em ?? null,
        solucaoMarcadaEm: extrasOrdem.get(o.id)?.solucao_marcada_em ?? null,
        resolvedAt: o.resolvedAt ?? null,
      })),
      // Só os que ainda não confirmaram tudo (completo = sem decisão).
      confortoPrazos: ((adequacao.data ?? []) as unknown as { property_id: string; prazo_ate: string; pausado_em: string | null; properties: Titulo }[])
        .filter((a) => itensFaltantes(declPor.get(a.property_id) ?? []).length > 0)
        .map((a) => ({ propertyId: a.property_id, imovel: titulo(a.properties), prazoAte: a.prazo_ate, pausado: !!a.pausado_em })),
      pendenciasDono: ((pDono.data ?? []) as unknown as LinhaPendencia[]).map(pendencia),
      pendenciasMorador: ((pMorador.data ?? []) as unknown as LinhaPendencia[]).map(pendencia),
      fotosNivelRecusadas: ((fotosRec.data ?? []) as unknown as { property_id: string; chave: string; motivo_recusa: string | null; properties: Titulo & { status?: string | null } }[]).map((f) => ({
        propertyId: f.property_id,
        imovel: titulo(f.properties),
        chave: f.chave,
        motivo: f.motivo_recusa,
        // E143: o link vai ao nível do contexto (rascunho → Passo 5; publicado → edição).
        status: f.properties?.status ?? null,
      })),
      candidaturas: ((leads.data ?? []) as unknown as { id: string; property_id: string; status: string; property: Titulo }[]).map((l) => ({
        id: l.id,
        propertyId: l.property_id,
        imovel: titulo(l.property),
        status: l.status,
      })),
    };
  } catch (e) {
    if (opcoes.exigir) throw e;
    return VAZIO;
  }
}

/**
 * E1501: o pedido de moradia no ar do morador (o mesmo recorte do mural: ativo e não expirado) e os fatos da porta —
 * situacaoDoInquilino e lerChaveSms, as fontes de avisarCompativeisDoPedido. Sem pedido no ar: porta null.
 */
async function portaDoPedidoAtivo(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  userId: string,
): Promise<{ porta: PortaDoPedidoParaDecisao | null; error: unknown }> {
  const { data, error } = await admin
    .from("pedidos_moradia")
    .select("id, criado_em")
    .eq("inquilino_id", userId)
    .eq("status", "ativo")
    .gt("expira_em", new Date().toISOString())
    .order("criado_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return { porta: null, error };
  const [situacao, sms] = await Promise.all([situacaoDoInquilino(admin, userId), lerChaveSms()]);
  return { porta: { pedidoId: data.id as string, criadoEm: (data.criado_em as string | null) ?? null, situacao, sms }, error: null };
}

/**
 * Adendo 59.1, Parte A — imóveis do dono cujo nível caiu por pendência aberta de item de nível ("não confere" na
 * entrada). Compara o nível com e sem as pendências (regras puras); no máximo 10 imóveis por leitura.
 */
async function quedasDeNivel(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  abertas: (LinhaPendencia & { property_id: string })[],
): Promise<NonNullable<DadosDecisoes["quedasNivel"]>> {
  const porImovel = new Map<string, (LinhaPendencia & { property_id: string })[]>();
  for (const p of abertas) {
    if (!p.property_id || !(ehChaveNivel(p.chave) || p.chave === CHAVE_RUIDO_CONFERENCIA)) continue;
    porImovel.set(p.property_id, [...(porImovel.get(p.property_id) ?? []), p]);
  }
  const out: NonNullable<DadosDecisoes["quedasNivel"]> = [];
  for (const [propertyId, pend] of [...porImovel].slice(0, 10)) {
    try {
      const q = quedaPorPendencia(await entradaDoNivel(admin, propertyId));
      if (!q) continue;
      const causas = pend.filter((p) => q.itens.includes(p.chave)).sort((a, b) => a.prazo_ate.localeCompare(b.prazo_ate));
      out.push({
        propertyId,
        imovel: titulo(pend[0].properties),
        de: q.de,
        para: q.para,
        itens: q.itens,
        contratoId: (causas[0] ?? pend[0]).contrato_id,
        prazoAte: (causas[0] ?? pend[0]).prazo_ate,
      });
    } catch {
      /* sem a 0213: sem queda para mostrar */
    }
  }
  return out;
}
