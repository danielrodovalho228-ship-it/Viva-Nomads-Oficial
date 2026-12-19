import { camposDePrecoDoRascunho } from "@/lib/anuncio/preco-do-rascunho";
import { lerProximidades } from "@/lib/data/proximidades";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { enriquecerComCache } from "@/lib/busca/cache-da-busca";
import { chegadaEPedidoDaLinha, type LinhaChegadaEPedido } from "@/lib/anuncio/chegada-e-pedido";
import { createClient } from "@/lib/supabase/server";
import { usuarioDaLeitura } from "@/lib/supabase/usuario-da-leitura";
import { comNovaTentativa } from "@/lib/nova-tentativa";
import { lerTodasAsLinhas } from "@/lib/data/leitura-paginada";
import { isExemplo } from "@/lib/demo-listing";
import { createPublicClient } from "@/lib/supabase/public";
import type { Property, AmenityGroup } from "@/lib/types";
import { SAMPLE_PROPERTIES } from "@/lib/properties";
import { primeiroPerfilPublico, type PerfilPublicoDono } from "@/lib/data/perfil-publico-dono";
import { createAdminClient } from "@/lib/supabase/admin";
import { ocupacaoDaBusca } from "@/lib/data/ocupacao";
import { alertarFalhaDaOcupacao, alertarFalhaDaVitrine } from "@/lib/notifications/alertas-operacionais";
import { PRECO_JUSTO_COMPARADOR } from "@/lib/flags";
import { comparacaoParaFicha, decidirSelo } from "@/lib/comparador-airbnb/comparacao";
import type { Conferencia } from "@/lib/comparador-airbnb/antifraude";
import { avisosDoMotor, COLUNAS_IMOVEL_PRECO, totalVivaDoImovel, type ImovelParaPreco } from "@/lib/comparador-airbnb/comparacao-servidor";
import { capaDoDraftData, ehUrlDeImagem, soFotosExistentes } from "@/lib/fotos-anuncio";
import { arquivosDoDono } from "@/lib/minimizacao/fotos-anuncio";
import { signAvatarPath } from "@/lib/data/avatar-url";
import { donoEhDeTeste, ehAnuncioDeTeste, semAnunciosDeContaTeste, semAnunciosDeTeste } from "@/lib/data/anuncio-teste";
import { comCoordenadaAproximada } from "@/lib/data/coordenada-aproximada";
import { ROTULOS_FILTRAVEIS, chavesFiltroDe } from "@/lib/busca/filtro-comodidades";
import { validarChecklistEstrutura } from "@/lib/selos-estrutura";
import { normalizarRegrasPets } from "@/lib/anuncio/pets-regras";
import { normalizarRegrasCasa } from "@/lib/anuncio/regras-casa";
import { normalizarDetalhes } from "@/lib/anuncio/detalhes-anuncio";
import { normalizarLimpezaEstadia } from "@/lib/anuncio/limpeza-estadia";
import { normalizarNegociacao } from "@/lib/anuncio/negociacao";
import { donoEmiteNota } from "@/lib/fiscal/nota-locacao";

/** Negociação pública e Mbps (0152); linha ausente ou sem configuração = nada. */
type LinhaMedida = { download_mbps: number | string; upload_mbps: number | string; latencia_ms: number; medido_em: string; valido_ate: string };
/** Linha da view internet_medida_publica → medição (Prompt 57). */
function medidaDaLinha(l: LinhaMedida | null): Medicao | undefined {
  if (!l) return undefined;
  return { downloadMbps: Number(l.download_mbps), uploadMbps: Number(l.upload_mbps), latenciaMs: Number(l.latencia_ms), medidoEm: l.medido_em, validoAte: l.valido_ate };
}

function negociacaoDaLinha(l: { negociacao?: unknown; internet_mbps?: unknown } | null) {
  return {
    negociacao: l?.negociacao ? normalizarNegociacao(l.negociacao) : undefined,
    internetMbps: mbpsValido(l?.internet_mbps) ?? undefined,
  };
}
import { mbpsValido } from "@/lib/anuncio/sugestoes-cadastro";
import type { Medicao } from "@/lib/internet-medida";
import { privacidadeDaLinha, type PrivacidadeLinha } from "@/lib/anuncio/privacidade";
import { nomeCurto } from "@/lib/perfil/perfil-publico";
import { normalizarFicha } from "@/lib/ficha-dentro/ficha-dentro";

/**
 * Perfil PÚBLICO do dono de um anúncio ativo. SERVER-ONLY: a função é SECURITY DEFINER e,
 * desde a 0133, só o service_role executa (anon/authenticated não chamam direto no banco).
 * Sem chave de serviço (local/sandbox) ou com erro, devolve null e o bloco não aparece.
 */
async function buscarPerfilPublicoDono(imovelId: string): Promise<PerfilPublicoDono | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  try {
    const { data } = await admin.rpc("perfil_publico_dono", { p_imovel: imovelId });
    return primeiroPerfilPublico(data as PerfilPublicoDono[] | null);
  } catch {
    return null;
  }
}

/**
 * Colunas SEGURAS de `properties` para leitura (público e dono). NUNCA inclui
 * exact_address, responsavel_local_*, draft_data ou sublease_doc_url — essas são
 * privadas (RPC property_private_details). DEVE espelhar o grant por coluna da
 * migração 0053; ao adicionar coluna nova em properties, inclua aqui E no grant
 * (o `npm run check:migracoes` avisa se divergir). Trocar `select("*")` por esta
 * lista é o que impede o PostgREST anônimo de puxar coluna sensível.
 */
export const PROPERTY_PUBLIC_COLUMNS =
  "id, owner_id, title, description, property_type, city, state, address, " +
  "lat, lng, bedrooms, bathrooms, area_m2, min_period_days, monthly_price, " +
  "utilities_mode, utilities_estimate, utilities_overage_margin, prep_fee, " +
  "checkout_cleaning_enabled, checkout_cleaning_fee, issues_invoice, " +
  "accepts_insurance, rating, review_count, status, ready_to_live_badge, " +
  "ready_to_live_score, tag_home_office, tag_work_located, tag_condo_approved, " +
  "ownership_type, sublease_authorized, video_url, created_at, faixas_aceitas, " +
  "garantias_aceitas, google_places, parking_spots, condo_fee, " +
  "descricao_gerada_por_ia, available_from, furnished, pets_allowed, " +
  "smoking_allowed, children_allowed, max_guests, available_until, " +
  "max_period_days, checkin_after, checkout_before, video_arquivo";

/*
  Camada de acesso a imóveis. Usa o Supabase quando configurado; caso
  contrário, cai para os dados de exemplo (modo demonstração).

  Leituras PÚBLICAS (listProperties, getProperty, por cidade) usam o cliente
  anônimo SEM cookies — não forçam render dinâmico (evita DYNAMIC_SERVER_USAGE)
  e respeitam a RLS pública. Já listMyProperties usa o cliente de servidor com
  sessão (precisa de auth.uid()).
*/

interface PropertyRow {
  id: string;
  /** Só para o filtro de conta de teste (E131) — não vai para o Property público. */
  owner_id?: string | null;
  title: string;
  description: string | null;
  property_type: string | null;
  city: string;
  state: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  area_m2: number | null;
  min_period_days: number;
  monthly_price: number;
  utilities_mode: string | null;
  utilities_estimate: number | null;
  utilities_overage_margin: number | null;
  prep_fee: number | null;
  checkout_cleaning_enabled: boolean | null;
  checkout_cleaning_fee: number | null;
  issues_invoice: boolean | null;
  accepts_insurance: boolean | null;
  rating: number | null;
  review_count: number | null;
  status: string;
  ready_to_live_badge: boolean | null;
  ready_to_live_score: number | null;
  tag_home_office: boolean | null;
  tag_work_located: boolean | null;
  tag_condo_approved: boolean | null;
  ownership_type: string | null;
  sublease_authorized: boolean | null;
  video_url: string | null;
  video_arquivo?: string | null;
  created_at: string | null;
  faixas_aceitas: string[] | null;
  garantias_aceitas: string[] | null;
  google_places: { place_id: string; categoria: string; rotulo?: string }[] | null;
  // Enriquecimento (migração 0018 — podem não existir se a migração não rodou).
  parking_spots: number | null;
  condo_fee: number | null;
  descricao_gerada_por_ia: boolean | null;
  available_from: string | null;
  furnished: boolean | null;
  pets_allowed: boolean | null;
  smoking_allowed: boolean | null;
  children_allowed: boolean | null;
  max_guests: number | null;
  available_until: string | null;
  max_period_days: number | null;
  checkin_after: string | null;
  checkout_before: string | null;
}

/*
  Anúncios demonstração (os 3 imóveis de Uberlândia, com fotos próprias) ficam
  visíveis junto dos imóveis reais enquanto o catálogo real ainda está pequeno —
  assim a busca/home nunca aparecem vazias. Para esconder os demos quando houver
  catálogo real suficiente, defina NEXT_PUBLIC_SHOW_DEMO_PROPERTIES=false na Vercel.
*/
export function showDemoProperties(): boolean {
  return process.env.NEXT_PUBLIC_SHOW_DEMO_PROPERTIES !== "false";
}

/** Acrescenta os anúncios demo aos reais (sem duplicar por id), quando habilitado. */
function withDemos(real: Property[]): Property[] {
  if (!showDemoProperties()) return real;
  const realIds = new Set(real.map((p) => p.id));
  return [...real, ...SAMPLE_PROPERTIES.filter((p) => !realIds.has(p.id))];
}

function rowToProperty(row: PropertyRow): Property {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    propertyType: row.property_type ?? "Imóvel",
    city: row.city,
    state: row.state ?? "",
    neighborhood: row.address ?? "",
    lat: row.lat ?? 0,
    lng: row.lng ?? 0,
    bedrooms: row.bedrooms ?? 0,
    bathrooms: row.bathrooms ?? 0,
    areaM2: row.area_m2 ?? 0,
    minPeriodDays: row.min_period_days,
    monthlyPrice: Number(row.monthly_price),
    utilitiesMode: (row.utilities_mode as Property["utilitiesMode"]) ?? "fixed",
    utilitiesEstimate: Number(row.utilities_estimate ?? 0),
    utilitiesOverageMargin: Number(row.utilities_overage_margin ?? 20),
    prepFee: Number(row.prep_fee ?? 0),
    checkoutCleaningEnabled: row.checkout_cleaning_enabled ?? false,
    checkoutCleaningFee: Number(row.checkout_cleaning_fee ?? 0),
    issuesInvoice: row.issues_invoice ?? false,
    acceptsInsurance: row.accepts_insurance ?? false,
    rating: Number(row.rating ?? 0),
    reviewCount: Number(row.review_count ?? 0),
    status: row.status as Property["status"],
    readyToLiveBadge: row.ready_to_live_badge ?? false,
    readyToLiveScore: Number(row.ready_to_live_score ?? 0),
    tagHomeOffice: row.tag_home_office ?? false,
    tagWorkLocated: row.tag_work_located ?? false,
    tagCondoApproved: row.tag_condo_approved ?? false,
    ownershipType: (row.ownership_type as Property["ownershipType"]) ?? "own",
    subleaseAuthorized: row.sublease_authorized ?? undefined,
    videoUrl: row.video_url ?? undefined,
    videoArquivo: row.video_arquivo ?? undefined,
    createdAt: row.created_at ?? undefined,
    photos: [],
    amenities: [],
    workFeatures: [],
    nearbyWorkspaces: [],
    ownerName: "",
    // Enriquecimento (escalares; relações são carregadas por enrichProperty).
    parkingSpots: row.parking_spots ?? undefined,
    condoFee: row.condo_fee != null ? Number(row.condo_fee) : undefined,
    descricaoGeradaPorIa: row.descricao_gerada_por_ia === true,
    availableFrom: row.available_from ?? undefined,
    furnished: row.furnished ?? undefined,
    petsAllowed: row.pets_allowed ?? undefined,
    smokingAllowed: row.smoking_allowed ?? undefined,
    childrenAllowed: row.children_allowed ?? undefined,
    maxGuests: row.max_guests ?? undefined,
    availableUntil: row.available_until ?? undefined,
    maxPeriodDays: row.max_period_days ?? undefined,
    checkinAfter: row.checkin_after ?? undefined,
    checkoutBefore: row.checkout_before ?? undefined,
    faixasAceitas: row.faixas_aceitas ?? undefined,
    garantiasAceitas: row.garantias_aceitas ?? undefined,
    googlePlaces: row.google_places
      ? row.google_places.map((g) => ({ placeId: g.place_id, categoria: g.categoria, rotulo: g.rotulo }))
      : undefined,
  };
}

type SupabaseLike = NonNullable<Awaited<ReturnType<typeof createPublicClient>>>;

/**
 * Carrega as relações de um imóvel REAL (fotos, comodidades, espaços, proximidades,
 * avaliações, perfil do dono) de forma best-effort: se uma tabela ainda não existe
 * (migração 0018 não rodou) ou a consulta falha, aquela seção simplesmente fica
 * vazia — a UI a esconde. Nunca lança nem quebra a página.
 */
async function enrichProperty(supabase: SupabaseLike, base: Property, ownerId: string | null): Promise<Property> {
  const safe = async <T>(p: PromiseLike<{ data: T | null }>): Promise<T | null> => {
    try {
      const { data } = await p;
      return data ?? null;
    } catch {
      return null;
    }
  };

  const [photos, amenities, workspaces, proximities, reviews, owner, petsLinha, priv, limpezaLinha, negLinha, medidaLinha, chegadaLinha, regrasLinha, detalhesLinha, fichaLinha] = await Promise.all([
    safe(supabase.from("property_photos").select("url, sort_order").eq("property_id", base.id).order("sort_order")),
    safe(supabase.from("property_amenities").select("category, label, sort_order").eq("property_id", base.id).order("sort_order")),
    safe(supabase.from("property_workspaces").select("name, type, distance_m").eq("property_id", base.id)),
    // PERTO-B: as proximidades com distância/tempo calculados e "não mostrar" (sem a 0238, lê as colunas antigas).
    lerProximidades(supabase, base.id).catch(() => []),
    safe(supabase.from("avaliacoes").select("id, nota_geral, comentario_publico, publicada_em").eq("imovel_id", base.id).eq("papel_autor", "inquilino").eq("status", "publicada").order("publicada_em", { ascending: false })),
    ownerId ? safe(supabase.from("profiles").select("full_name, avatar_url, created_at, response_rate").eq("id", ownerId).maybeSingle()) : Promise.resolve(null),
    // Regras de pets (0119): coluna à parte para a página não quebrar se a migração atrasar.
    safe(supabase.from("properties").select("pets_regras").eq("id", base.id).maybeSingle()),
    // 0116: leitura à parte — sem a migração a consulta falha e o anúncio abre igual.
    safe(supabase.from("properties").select("sem_cameras_interior, cameras_externas, tipo_acesso, senha_trocada_estadia").eq("id", base.id).maybeSingle()),
    // Pacote de limpeza (0144): leitura à parte — sem a migração o anúncio abre igual.
    safe(supabase.from("properties").select("limpeza_estadia").eq("id", base.id).maybeSingle()),
    // Negociação pública e Mbps (0152): leitura à parte — sem a migração o anúncio abre igual.
    safe(supabase.from("properties").select("negociacao, internet_mbps").eq("id", base.id).maybeSingle()),
    // Internet medida no imóvel (Prompt 57): só a última validada do dono, vigente — sem a migração, nada.
    safe(supabase.from("internet_medida_publica").select("download_mbps, upload_mbps, latencia_ms, medido_em, valido_ate").eq("property_id", base.id).maybeSingle()),
    // 61-B (0225): leitura à parte — sem a migração o anúncio abre igual.
    safe(supabase.from("properties").select("tipo_entrada, mensagem_para_pedido, considerar_antes, considerar_antes_texto").eq("id", base.id).maybeSingle()),
    // CAMPOS-1 (0233): regras da casa estruturadas, leitura à parte — sem a migração o anúncio abre igual.
    safe(supabase.from("properties").select("regras_casa").eq("id", base.id).maybeSingle()),
    // CAMPOS-2 (0235): detalhes opcionais do anúncio, leitura à parte — sem a migração o anúncio abre igual.
    safe(supabase.from("properties").select("detalhes_anuncio").eq("id", base.id).maybeSingle()),
    // E660 (0316): ficha do que tem dentro, leitura à parte — sem a migração o anúncio abre igual.
    safe(supabase.from("properties").select("ficha_dentro").eq("id", base.id).maybeSingle()),
  ]);
  const privacidade = privacidadeDaLinha(priv as PrivacidadeLinha | null);

  // Resposta pública do proprietário (0128): leitura à parte — sem a migração o anúncio abre igual.
  const idsAvaliacoes = ((reviews as { id: string }[] | null) ?? []).map((r) => r.id);
  const respostas =
    idsAvaliacoes.length > 0
      ? await safe(supabase.from("avaliacao_respostas").select("avaliacao_id, texto").in("avaliacao_id", idsAvaliacoes))
      : null;
  const respostasPorAvaliacao = new Map(
    ((respostas as { avaliacao_id: string; texto: string }[] | null) ?? []).map((r) => [r.avaliacao_id, r.texto]),
  );

  // Comodidades agrupadas por categoria (na ordem de cadastro).
  const groupsMap = new Map<string, string[]>();
  for (const a of (amenities as { category: string; label: string }[] | null) ?? []) {
    if (!groupsMap.has(a.category)) groupsMap.set(a.category, []);
    groupsMap.get(a.category)!.push(a.label);
  }
  const amenityGroups: AmenityGroup[] = [...groupsMap.entries()].map(([category, items]) => ({
    category: category as AmenityGroup["category"],
    items,
  }));

  // E1107: a identidade do dono não passa por aqui — o selo vem da fonte única (estadoIdentidade), no bloco do dono.
  type LinhaDono = { full_name: string | null; avatar_url: string | null; created_at: string | null; response_rate: number | null };
  let ownerRow = owner as LinhaDono | null;
  // Visitante (RLS de profiles só libera o próprio perfil): perfil PÚBLICO do dono pela
  // função da 0131 (chamada no servidor com service_role, 0133) — só primeiro nome, foto, desde e taxa de resposta, e só de
  // anúncio ativo (ordem d943f893). Sem a migração, a chamada falha e o bloco não aparece.
  if (!ownerRow && ownerId) {
    const d = await buscarPerfilPublicoDono(base.id);
    if (d)
      ownerRow = { full_name: d.nome, avatar_url: d.avatar_url, created_at: d.desde, response_rate: d.taxa_resposta };
  }

  // Foto do proprietário é PÚBLICA (podeVerAvatar owner = true). O bucket é
  // privado, então assinamos o caminho no servidor (admin) — null vira iniciais.
  const ownerAvatarUrl = await signAvatarPath(ownerRow?.avatar_url ?? null, ownerId);

  return {
    ...base,
    photos: ((photos as { url: string }[] | null) ?? []).map((p) => p.url),
    amenities: ((amenities as { label: string }[] | null) ?? []).map((a) => a.label),
    amenityGroups: amenityGroups.length > 0 ? amenityGroups : undefined,
    nearbyWorkspaces: ((workspaces as { name: string; type: string; distance_m: number | null }[] | null) ?? []).map((w) => ({
      name: w.name,
      type: w.type as Property["nearbyWorkspaces"][number]["type"],
      distanceM: w.distance_m ?? 0,
    })),
    proximities: proximities ?? [],
    // Avaliação real de quem morou (0089): sem nome digitado — "Inquilino verificado".
    reviews: ((reviews as { id: string; nota_geral: number; comentario_publico: string | null; publicada_em: string | null }[] | null) ?? []).map((r) => ({
      id: r.id,
      author: "Inquilino verificado",
      rating: Number(r.nota_geral),
      comment: r.comentario_publico ?? "",
      date: r.publicada_em ?? undefined,
      reply: respostasPorAvaliacao.get(r.id),
    })),
    petsRegras: normalizarRegrasPets((petsLinha as { pets_regras?: unknown } | null)?.pets_regras) ?? undefined,
    limpezaEstadia: normalizarLimpezaEstadia((limpezaLinha as { limpeza_estadia?: unknown } | null)?.limpeza_estadia) ?? undefined,
    regrasCasa: normalizarRegrasCasa((regrasLinha as { regras_casa?: unknown } | null)?.regras_casa) ?? undefined,
    fichaDentro: normalizarFicha((fichaLinha as { ficha_dentro?: unknown } | null)?.ficha_dentro) ?? undefined,
    detalhesAnuncio: normalizarDetalhes((detalhesLinha as { detalhes_anuncio?: unknown } | null)?.detalhes_anuncio) ?? undefined,
    ...negociacaoDaLinha(negLinha as { negociacao?: unknown; internet_mbps?: unknown } | null),
    internetMedida: medidaDaLinha(medidaLinha as LinhaMedida | null),
    chegadaEPedido: chegadaEPedidoDaLinha(chegadaLinha as LinhaChegadaEPedido | null),
    privacidade,
    // E427: o que chega à página pública (estática e indexável) já é o nome ABREVIADO — nunca o nome inteiro nem o e-mail.
    ownerName: nomeCurto(ownerRow?.full_name) ?? base.ownerName,
    ownerId: ownerId ?? base.ownerId,
    owner: ownerRow
      ? {
          name: nomeCurto(ownerRow.full_name) ?? "Proprietário",
          avatarUrl: ownerAvatarUrl ?? undefined,
          memberSince: ownerRow.created_at ?? undefined,
          responseRate: ownerRow.response_rate ?? undefined,
        }
      : undefined,
  };
}

/**
 * E131: ids das CONTAS DE TESTE entre os donos da lista (só os ids — nenhum outro dado do perfil sai daqui). A chave
 * pública não lê profiles; a leitura é no servidor, com a chave de serviço, como as outras deste arquivo. Falha = null
 * (regressão de 05/12/2026: a vitrine falha FECHADA — ver donoEhDeTeste — e a falha fica no log).
 */
async function donosDeTeste(linhas: PropertyRow[]): Promise<Set<string> | null> {
  const donos = [...new Set(linhas.map((r) => r.owner_id).filter((id): id is string => !!id))];
  if (donos.length === 0) return new Set();
  try {
    const admin = createAdminClient();
    if (!admin) {
      console.error("[vitrine] contas de teste ilegíveis: sem a chave de serviço");
      await alertarFalhaDaVitrine("sem a chave de serviço");
      return null;
    }
    const { data, error } = await admin.from("profiles").select("id").in("id", donos).eq("is_teste", true);
    if (error || !data) {
      console.error("[vitrine] contas de teste ilegíveis:", error?.message ?? "sem dados");
      await alertarFalhaDaVitrine(error?.message ?? "sem dados");
      return null;
    }
    return new Set((data as { id: string }[]).map((r) => r.id));
  } catch (e) {
    console.error("[vitrine] contas de teste ilegíveis:", e instanceof Error ? e.message : e);
    await alertarFalhaDaVitrine(e instanceof Error ? e.message : "exceção");
    return null;
  }
}

/**
 * Fora da vitrine pública: anúncio com a marca de teste no título E anúncio de conta de teste (E93 + E131). Filtra as
 * LINHAS do banco (o owner_id não vai para o Property que chega ao navegador).
 */
async function semAnunciosDeTesteNaVitrine(linhas: PropertyRow[], incluirTeste = false): Promise<Property[]> {
  if (incluirTeste) return comAnunciosDeTesteMarcados(linhas);
  const semMarca = semAnunciosDeTeste(linhas);
  const semConta = semAnunciosDeContaTeste(
    semMarca.map((r) => ({ ...r, ownerId: r.owner_id ?? null })),
    await donosDeTeste(semMarca),
  );
  return semConta.map(rowToProperty).map(comCoordenadaAproximada);
}

/**
 * E571 (decisão do Daniel, 04/11/2026): só para a busca de uma CONTA DE TESTE logada — os anúncios de teste ativos
 * entram, marcados com `deTeste` (fora do JSON-LD e de qualquer saída pública). Ninguém mais recebe essa lista.
 */
async function comAnunciosDeTesteMarcados(linhas: PropertyRow[]): Promise<Property[]> {
  const contasTeste = await donosDeTeste(linhas);
  return linhas.map((r) => {
    const p = comCoordenadaAproximada(rowToProperty(r));
    return ehAnuncioDeTeste(r.title) || donoEhDeTeste(r.owner_id, contasTeste) ? { ...p, deTeste: true } : p;
  });
}

/** E579: imóvel → dono, das linhas do banco (só no servidor; o Property da busca não leva o owner_id). */
export function donoPorImovelDasLinhas(linhas: readonly { id: string; owner_id?: string | null }[]): Map<string, string> {
  return new Map(linhas.filter((r) => !!r.owner_id).map((r) => [r.id, r.owner_id as string]));
}

export async function listProperties(opcoes: { incluirTeste?: boolean } = {}): Promise<Property[]> {
  const supabase = createPublicClient();
  // Modo demonstração (sem Supabase): dados de exemplo.
  if (!supabase) return SAMPLE_PROPERTIES;

  try {
    // Uma nova tentativa automática com espera curta (ordem aad2b751: erro transitório na home).
    const { data, error } = await comNovaTentativa(
      async () =>
        await supabase
          .from("properties")
          .select(`${PROPERTY_PUBLIC_COLUMNS}, updated_at`)
          .eq("status", "active")
          .order("created_at", { ascending: false })
          .order("id", { ascending: true }),
      (r) => !!r.error || !r.data,
    );

    // Diagnóstico (FASE 0): a chave anon NÃO lança quando a RLS bloqueia — ela
    // devolve data=[] e error=null. Logamos o error para distinguir "0 imóveis"
    // (banco vazio, normal) de "erro ao buscar" (RLS/coluna/permissão).
    if (error) console.error("[listProperties] Supabase error:", error.code, error.message);
    // Imóveis reais + anúncios demo (enquanto o flag estiver ligado), sem 500.
    if (error || !data) return withDemos([]);
    // Anúncio de teste do QA (marca no título ou conta de teste — E131) nunca aparece ao visitante.
    // E571: a conta de teste logada (só ela, decidido no servidor pela página da busca) vê os anúncios de teste.
    const linhas = data as unknown as (PropertyRow & { updated_at?: string | null })[];
    // Cache da /buscar (§28): quem aparece é decidido AQUI, a cada visita (RLS da chave anónima + filtro de teste).
    const mapped = await semAnunciosDeTesteNaVitrine(data as unknown as PropertyRow[], opcoes.incluirTeste === true);
    await attachCoverPhotos(supabase, mapped); // capa real para os cards (best-effort) — fresca a cada visita
    // Os 9 enriquecimentos públicos (avaliações, comodidades, acessibilidade, preço justo, pets, internet, nível, ruído,
    // negociação) vêm da cache, chaveada pela lista desta visita e pelo updated_at de cada linha (lib/busca/cache-da-busca).
    await enriquecerComCache(mapped, { cliente: supabase, enriquecer: enriquecerPublico, guardar: unstable_cache, versao: versaoDasLinhas(linhas) });
    if (PRECO_JUSTO_COMPARADOR) await attachPrecoJusto(supabase, mapped); // selo pelo motor: chave de serviço e a hora — fresco
    await attachBloqueios(supabase, mapped); // datas bloqueadas (do dono e importadas), para a data de entrada da busca (Prompt 53) — fresco
    // E574/E579: dono PJ que declarou emitir nota fiscal da locação (filtro da busca; best-effort). O dono sai das linhas.
    await attachNotaDono(mapped, donoPorImovelDasLinhas(data as unknown as PropertyRow[]));
    return withDemos(mapped);
  } catch (e) {
    // Falha de rede/consulta → só os demos (ou vazio, se desligados), nunca 500.
    console.error("[listProperties] consulta falhou:", e instanceof Error ? e.message : e);
    return withDemos([]);
  }
}

/**
 * Cache da /buscar (§28): os enriquecimentos que só descrevem anúncios JÁ visíveis, lidos com a chave anónima, na ordem
 * de antes. Nada aqui decide se um anúncio aparece, nem lê com a chave de serviço (o selo pelo motor fica de fora).
 */
async function enriquecerPublico(supabase: SupabaseLike, mapped: Property[]): Promise<void> {
  await attachReviewAggregates(supabase, mapped); // nota/contagem REAL (fonte única)
  await attachComodidadesFiltro(supabase, mapped); // Wi-Fi/cozinha/garagem/lavar, para os filtros da busca (best-effort)
  await attachAcessibilidade(supabase, mapped); // E1390: acessibilidade informada pelo dono, para o filtro da busca (best-effort)
  if (!PRECO_JUSTO_COMPARADOR) await attachPrecoJusto(supabase, mapped); // selo Preço justo (0130; best-effort)
  await attachPetsRegras(supabase, mapped); // porte máximo de pet, para o filtro da busca (0119; best-effort)
  await attachInternet(supabase, mapped); // internet informada e medida, para o filtro da busca (Prompt 57 fase 2; best-effort)
  await attachNivel(supabase, mapped); // nível Essencial/Conforto/Premium, para o filtro "a partir de" (59.1; best-effort)
  await attachRuido(supabase, mapped); // filtros pacote 1: "Ambiente silencioso" (best-effort)
  await attachNegociacao(supabase, mapped); // "Aceita negociação": selo do cartão e filtro da busca (E439; best-effort)
}

/** A versão de cada linha para a chave da cache: gravou na linha (o gatilho da 0346 muda o updated_at) → chave nova. */
function versaoDasLinhas(linhas: readonly { id: string; updated_at?: string | null }[]): string[] {
  return linhas.map((r) => `${r.id}@${r.updated_at ?? ""}`);
}

/**
 * E631: a lista pública de um proprietário, num lugar só — status ativo e o MESMO filtro de vitrine (sem anúncio de
 * teste nem de conta de teste). A página do proprietário lista isto e o cartão do anúncio conta isto: o número não pode
 * divergir entre as superfícies (antes o cartão lia a contagem crua do banco e mostrava "10" onde a página mostrava "0").
 */
async function linhasPublicasDoDono(supabase: NonNullable<ReturnType<typeof createPublicClient>>, donoId: string): Promise<Property[] | null> {
  const { data, error } = await supabase
    .from("properties")
    .select(PROPERTY_PUBLIC_COLUMNS)
    .eq("owner_id", donoId)
    .eq("status", "active")
    .order("created_at", { ascending: false })
          .order("id", { ascending: true });
  if (error || !data) return null;
  const mapped = await semAnunciosDeTesteNaVitrine(data as unknown as PropertyRow[]);
  return mapped;
}

/** Imóveis ATIVOS de um proprietário, para a página pública dele (prompt 6). Anúncio de teste fica de fora. */
export async function listPropertiesDoProprietario(donoId: string): Promise<Property[]> {
  const supabase = createPublicClient();
  if (!supabase || !/^[0-9a-f-]{36}$/i.test(donoId)) return [];
  try {
    const mapped = await linhasPublicasDoDono(supabase, donoId);
    if (!mapped) return [];
    await attachCoverPhotos(supabase, mapped);
    await attachReviewAggregates(supabase, mapped);
    // E416 (01/11): o cartão do anúncio é o mesmo da busca — nível (Essencial/Conforto/Premium) e selo Preço justo
    // vinham só na vitrine (listProperties); na página pública do proprietário, o mesmo anúncio saía sem eles.
    await attachPrecoJusto(supabase, mapped);
    await attachNivel(supabase, mapped);
    await attachRuido(supabase, mapped);
    // E416 (05/11): o selo "Aceita negociação" também no cartão da página pública do proprietário.
    await attachNegociacao(supabase, mapped);
    return mapped;
  } catch {
    return [];
  }
}

/** E1048: anúncios ATIVOS do dono, sem o filtro de vitrine (só para o cartão do dono conta de teste). null = não deu para contar. */
async function contarAtivosDoDono(supabase: NonNullable<ReturnType<typeof createPublicClient>>, donoId: string): Promise<number | null> {
  const { data, error } = await supabase.from("properties").select("id").eq("owner_id", donoId).eq("status", "active");
  if (error || !data) return null;
  return data.length;
}

/** E631: quantos imóveis a página pública do proprietário lista (a mesma consulta e o mesmo filtro). null = não deu para contar. */
export async function contarImoveisPublicosDoDono(donoId: string, opcoes: { incluirTeste?: boolean } = {}): Promise<number | null> {
  const supabase = createPublicClient();
  if (!supabase || !/^[0-9a-f-]{36}$/i.test(donoId)) return null;
  try {
    // E1048: dono conta de teste → a vitrine tiraria todos os anúncios dele e o cartão diria 0; conta os ativos dele.
    if (opcoes.incluirTeste === true) return await contarAtivosDoDono(supabase, donoId);
    return (await linhasPublicasDoDono(supabase, donoId))?.length ?? null;
  } catch {
    return null;
  }
}

async function getPropertySemCache(id: string): Promise<Property | undefined> {
  const supabase = createPublicClient();
  // Modo demonstração (sem Supabase): dados de exemplo.
  if (!supabase) return SAMPLE_PROPERTIES.find((p) => p.id === id);
  // Anúncio de exemplo (id não-uuid, ex.: "ube-001"): nem consulta o banco —
  // a coluna é uuid e a consulta só voltava 400.
  if (isExemplo(id)) return showDemoProperties() ? SAMPLE_PROPERTIES.find((p) => p.id === id) : undefined;

  try {
    // `maybeSingle` devolve null (sem erro) para zero linhas — evita o PGRST116
    // do `.single()` virar 500. Só imóveis ATIVOS são públicos: rascunho/pausado
    // por URL direta → 404 (não vaza). id mal formado cai no catch → 404.
    const { data, error } = await supabase
      .from("properties")
      .select(PROPERTY_PUBLIC_COLUMNS)
      .eq("id", id)
      .eq("status", "active")
      .maybeSingle();
    if (error) console.error("[getProperty] Supabase error:", error.code, error.message);
    // Sem linha no banco: cai para o anúncio demo de mesmo id (se habilitado).
    if (!data) return showDemoProperties() ? SAMPLE_PROPERTIES.find((p) => p.id === id) : undefined;
    // Página pública: coordenada aproximada no servidor (a exata só no painel do dono).
    const base = comCoordenadaAproximada(rowToProperty(data as unknown as PropertyRow));
    await attachPrecoJusto(supabase, [base]);
    // Pista 3 (ORDEM-DUET-2302): o alerta da busca salva e o resumo semanal leem o anúncio por aqui (filtro "?acess=").
    await attachAcessibilidade(supabase, [base]);
    base.ownerId = base.ownerId ?? (data as { owner_id?: string }).owner_id ?? undefined;
    await attachNotaDono([base]); // E574: o motivo de denúncia "Não emitiu a nota fiscal declarada" só com a declaração
    return enrichProperty(supabase, base, (data as { owner_id?: string }).owner_id ?? null);
  } catch {
    return showDemoProperties() ? SAMPLE_PROPERTIES.find((p) => p.id === id) : undefined;
  }
}

/** Um anúncio público; a mesma consulta vale para layout, metadados e página na mesma requisição. */
export const getProperty = cache(getPropertySemCache);

/**
 * 64-B: anúncio PAUSADO por URL direta (link já compartilhado, favorito, push): não é 404 — a página diz "Este anúncio
 * está pausado", só com o título e a cidade (sem preço, sem foto, sem botão de pedido). Rascunho continua 404.
 */
export const anuncioPausadoPublico = cache(async (id: string): Promise<{ id: string; titulo: string; cidade: string | null } | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin.from("properties").select("id, title, city").eq("id", id).eq("status", "paused").maybeSingle();
  const p = data as { id: string; title: string | null; city: string | null } | null;
  return p ? { id: p.id, titulo: p.title ?? "Anúncio", cidade: p.city } : null;
});

/**
 * Carrega um imóvel do PRÓPRIO dono para edição — qualquer status (inclusive
 * rascunho/pausado), com o cliente autenticado (a RLS garante que só o dono lê o
 * dele). Em modo demonstração, cai no imóvel de exemplo de mesmo id.
 */
export async function getPropertyForOwner(id: string): Promise<Property | undefined> {
  const supabase = await createClient();
  if (!supabase) return SAMPLE_PROPERTIES.find((p) => p.id === id);
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return undefined;
    if (isExemplo(id)) return SAMPLE_PROPERTIES.find((p) => p.id === id);
    const { data } = await supabase
      .from("properties")
      .select(PROPERTY_PUBLIC_COLUMNS)
      .eq("id", id)
      .eq("owner_id", user.id)
      .maybeSingle();
    if (!data) return SAMPLE_PROPERTIES.find((p) => p.id === id);
    const base = rowToProperty(data as unknown as PropertyRow);
    // 0091: só o "tem documento" (nunca o caminho). Sem a migração, fica indefinido.
    const { data: aut } = await supabase.from("properties").select("autorizacao_anexada, sublease_doc_tipo").eq("id", id).eq("owner_id", user.id).maybeSingle();
    if (aut && typeof (aut as { autorizacao_anexada?: unknown }).autorizacao_anexada === "boolean")
      base.autorizacaoAnexada = (aut as { autorizacao_anexada: boolean }).autorizacao_anexada;
    const tipoDoc = (aut as { sublease_doc_tipo?: unknown } | null)?.sublease_doc_tipo;
    if (typeof tipoDoc === "string") base.subleaseDocTipo = tipoDoc;
    await attachPrecoJusto(supabase, [base]);
    return enrichProperty(supabase, base, user.id);
  } catch {
    return undefined;
  }
}

/** Anexa as fotos (capa) aos imóveis reais para os cards da busca. Best-effort. */
async function attachCoverPhotos(supabase: SupabaseLike, list: Property[]): Promise<void> {
  if (list.length === 0) return;
  try {
    const ids = list.map((p) => p.id);
    // E1051: a lista inteira passa de max_rows (1000) — em páginas, numa ordem total, para nenhum anúncio perder fotos
    // (e cair na relevância) conforme a ordem do heap. Antes: uma consulta só, cortada a meio, diferente a cada carregamento.
    const data = await lerTodasAsLinhas<{ property_id: string; url: string }>((de, ate) =>
      supabase
        .from("property_photos")
        .select("property_id, url, sort_order")
        .in("property_id", ids)
        .order("property_id")
        .order("sort_order")
        .order("url")
        .range(de, ate),
    );
    const byProp = new Map<string, string[]>();
    for (const row of data) {
      if (!byProp.has(row.property_id)) byProp.set(row.property_id, []);
      byProp.get(row.property_id)!.push(row.url);
    }
    for (const p of list) {
      const urls = byProp.get(p.id);
      if (urls && urls.length > 0) p.photos = urls;
    }
  } catch {
    /* tabela ausente / falha → mantém sem fotos */
  }
}

/**
 * Sincroniza `rating`/`reviewCount` dos cards a partir das avaliações REAIS
 * (`avaliacoes` publicadas pelo inquilino, 0089) — a MESMA fonte da página de detalhe e do JSON-LD. Assim o
 * card nunca mostra uma contagem diferente da que o usuário vê no anúncio.
 * Best-effort: tabela ausente/consulta falha → mantém os escalares como vieram.
 */
/** Regras de pets (porte máximo) dos anúncios da lista, para o filtro da busca. Best-effort: coluna ausente → sem regras. */
/** Uma consulta só para a lista inteira, limitada aos 4 rótulos filtráveis (≤ 4 linhas por imóvel). */
async function attachComodidadesFiltro(supabase: SupabaseLike, list: Property[]): Promise<void> {
  if (list.length === 0) return;
  try {
    const { data } = await supabase
      .from("property_amenities")
      .select("property_id, label")
      .in("property_id", list.map((p) => p.id))
      .in("label", ROTULOS_FILTRAVEIS);
    const rotulos = new Map<string, string[]>();
    for (const r of (data as { property_id: string; label: string }[] | null) ?? []) {
      rotulos.set(r.property_id, [...(rotulos.get(r.property_id) ?? []), r.label]);
    }
    for (const p of list) p.comodidadesFiltro = chavesFiltroDe(rotulos.get(p.id) ?? []);
  } catch {
    /* sem a tabela, o filtro só enxerga o que o imóvel já traz */
  }
}

/**
 * E1390: itens de acessibilidade que o PROPRIETÁRIO marcou (imovel_estrutura, 0228) — uma consulta só para a lista. A
 * RLS da 0228 já limita a leitura a anúncio ativo. Sem a tabela ou sem linha: sem a informação (não passa no filtro).
 */
async function attachAcessibilidade(supabase: SupabaseLike, list: Property[]): Promise<void> {
  if (list.length === 0) return;
  try {
    const { data } = await supabase.from("imovel_estrutura").select("property_id, checklist").in("property_id", list.map((p) => p.id));
    const porId = new Map<string, string[]>();
    for (const r of (data as { property_id: string; checklist: unknown }[] | null) ?? []) {
      const v = validarChecklistEstrutura(r.checklist);
      if (v.ok) porId.set(r.property_id, Object.entries(v.checklist).filter(([, sim]) => sim === true).map(([k]) => k));
    }
    for (const p of list) p.acessibilidade = porId.get(p.id) ?? [];
  } catch {
    /* sem a tabela, ninguém passa no filtro de acessibilidade */
  }
}

/** Selo "Preço justo" (0130): coluna calculada no banco; sem a migração, ninguém ganha selo. Best-effort. */
async function attachPrecoJusto(supabase: SupabaseLike, list: Property[]): Promise<void> {
  const reais = list.filter((p) => !isExemplo(p.id));
  if (reais.length === 0) return;
  // E399-C (chave PRECO_JUSTO_COMPARADOR): o selo sai do motor — link conferido, dado de até 14 dias e Total por mês
  // ESTRITAMENTE menor que 30 noites no Airbnb. Desligada (produção), vale a regra de hoje (0277).
  if (PRECO_JUSTO_COMPARADOR) {
    await attachPrecoJustoPeloMotor(reais);
    return;
  }
  try {
    const { data, error } = await supabase
      .from("properties")
      .select("id, preco_justo, airbnb_monthly_price")
      .in("id", reais.map((p) => p.id));
    if (error) return;
    const porId = new Map(
      ((data as { id: string; preco_justo: boolean | null; airbnb_monthly_price: number | null }[] | null) ?? []).map((r) => [r.id, r]),
    );
    for (const p of reais) {
      const r = porId.get(p.id);
      p.precoJusto = r?.preco_justo === true;
      if (r?.airbnb_monthly_price) p.airbnbMonthlyPrice = Number(r.airbnb_monthly_price);
    }
  } catch {
    /* sem a coluna, sem selo */
  }
}

/** E399-C: o selo pelo motor (tabela fechada 0279/0280, lida pelo servidor). Sem leitura, ninguém ganha selo. */
async function attachPrecoJustoPeloMotor(reais: Property[]): Promise<void> {
  for (const p of reais) p.precoJusto = false;
  const admin = createAdminClient();
  if (!admin) return;
  try {
    const { data, error } = await admin
      .from("preco_justo_airbnb")
      .select(`property_id, conferencia, total_30_noites, consultado_em, fonte, properties!inner(${COLUNAS_IMOVEL_PRECO})`)
      .in("property_id", reais.map((p) => p.id));
    if (error) return;
    const agora = new Date();
    const porId = new Map(
      ((data ?? []) as unknown as { property_id: string; conferencia: Conferencia; total_30_noites: number | null; consultado_em: string | null; fonte: string | null; properties: ImovelParaPreco }[]).map((r) => [r.property_id, r]),
    );
    for (const p of reais) {
      const r = porId.get(p.id);
      if (!r) continue;
      const entrada = { totalViva: totalVivaDoImovel(r.properties), total30: r.total_30_noites == null ? null : Number(r.total_30_noites), consultadoEm: r.consultado_em, conferencia: r.conferencia };
      p.precoJusto = decidirSelo(entrada, agora).selo;
      // Pacote 3: o que a ficha mostra (só com selo; sem o número do anúncio).
      p.comparacaoAirbnb = comparacaoParaFicha({ ...entrada, fonte: r.fonte }, agora);
    }
  } catch {
    /* sem a tabela, sem selo */
  }
}

/** Prompt 57, fase 2: Mbps informado pelo dono e a medição válida (view pública) de cada imóvel da lista. */
async function attachInternet(supabase: SupabaseLike, list: Property[]): Promise<void> {
  if (list.length === 0) return;
  const ids = list.map((p) => p.id);
  try {
    const [{ data: inf }, { data: med }] = await Promise.all([
      supabase.from("properties").select("id, internet_mbps").in("id", ids),
      supabase.from("internet_medida_publica").select("property_id, download_mbps, upload_mbps, latencia_ms, medido_em, valido_ate").in("property_id", ids),
    ]);
    const informada = new Map(((inf as { id: string; internet_mbps: unknown }[] | null) ?? []).map((r) => [r.id, mbpsValido(r.internet_mbps) ?? undefined]));
    const medida = new Map(((med as (LinhaMedida & { property_id: string })[] | null) ?? []).map((r) => [r.property_id, medidaDaLinha(r)]));
    for (const p of list) {
      p.internetMbps = informada.get(p.id) ?? p.internetMbps;
      p.internetMedida = medida.get(p.id) ?? p.internetMedida;
    }
  } catch {
    /* sem a view ou a coluna, o filtro de internet não acha medição: ninguém passa como medido */
  }
}

/**
 * E439: negociação pública (properties.negociacao) de cada imóvel da lista, para o selo do cartão e o filtro
 * "Aceita negociação". Sem a leitura, ninguém ganha o selo nem passa no filtro (nunca um "aceita" inventado).
 */
/**
 * E574: o anúncio do dono PJ (MEI conta) que DECLAROU emitir nota fiscal da locação (profiles.emite_nota_locacao, 0294).
 * Lido pelo servidor (cliente de serviço): o público só recebe o booleano do selo, nunca o documento. Sem leitura ou
 * sem a coluna, ninguém ganha o selo (o filtro não acha ninguém) — best-effort.
 */
async function attachNotaDono(list: Property[], donoPorImovel?: ReadonlyMap<string, string>): Promise<void> {
  // E579 (lab t1132, L-97): na busca o Property NÃO leva o ownerId (o dono não vai ao navegador) — o cruzamento nunca
  // casava e o filtro "Emite nota fiscal" dava sempre 0. O dono vem das LINHAS do banco (donoPorImovel), no servidor.
  const donoDe = (p: Property) => donoPorImovel?.get(p.id) ?? p.ownerId ?? null;
  const reais = list.filter((p) => !isExemplo(p.id) && donoDe(p));
  for (const p of reais) p.emiteNotaDono = false;
  if (reais.length === 0) return;
  const admin = createAdminClient();
  if (!admin) return;
  try {
    const donos = [...new Set(reais.map((p) => donoDe(p) as string))];
    const { data, error } = await admin.from("profiles").select("id, person_type, emite_nota_locacao").in("id", donos);
    if (error) return;
    const porDono = new Map(((data ?? []) as { id: string; person_type: string | null; emite_nota_locacao: boolean | null }[]).map((r) => [r.id, r]));
    for (const p of reais) {
      const d = porDono.get(donoDe(p) as string);
      p.emiteNotaDono = donoEmiteNota({ tipoPessoa: d?.person_type ?? null, emiteNota: d?.emite_nota_locacao ?? null });
    }
  } catch {
    /* sem a coluna, sem selo */
  }
}

async function attachNegociacao(supabase: SupabaseLike, list: Property[]): Promise<void> {
  if (list.length === 0) return;
  try {
    const { data, error } = await supabase.from("properties").select("id, negociacao").in("id", list.map((p) => p.id));
    if (error) return;
    const porId = new Map(((data as { id: string; negociacao: unknown }[] | null) ?? []).map((r) => [r.id, r.negociacao]));
    for (const p of list) {
      const n = porId.get(p.id);
      if (n) p.negociacao = normalizarNegociacao(n);
    }
  } catch {
    /* sem a coluna: nenhum selo, e o filtro não acha ninguém */
  }
}

async function attachNivel(supabase: SupabaseLike, list: Property[]): Promise<void> {
  if (list.length === 0) return;
  try {
    const { data } = await supabase.from("imovel_nivel").select("property_id, nivel, nivel_vistoriado_em").in("property_id", list.map((p) => p.id));
    const porId = new Map(((data as { property_id: string; nivel: Property["nivel"]; nivel_vistoriado_em: string | null }[] | null) ?? []).map((r) => [r.property_id, r]));
    for (const p of list) {
      const r = porId.get(p.id);
      p.nivel = r?.nivel ?? p.nivel ?? null;
      if (r?.nivel_vistoriado_em) p.nivelVistoriado = true;
    }
  } catch {
    /* sem a 0211: ninguém tem nível e o filtro "a partir de" não acha ninguém */
  }
}

/**
 * Filtros pacote 1 ("Ambiente silencioso"): a classe de ruído declarada (imovel_nivel.ruido_classe) e as janelas de
 * isolamento acústico (imovel_ruido). Duas consultas para a lista inteira. Best-effort: falha = sem classe/isolamento,
 * e o filtro não acha ninguém (quem não declarou não entra).
 */
async function attachRuido(supabase: SupabaseLike, list: Property[]): Promise<void> {
  if (list.length === 0) return;
  try {
    const ids = list.map((p) => p.id);
    const { data: classes } = await supabase.from("imovel_nivel").select("property_id, ruido_classe").in("property_id", ids);
    const { data: ruido } = await supabase.from("imovel_ruido").select("property_id, isolamento_acustico").in("property_id", ids);
    const classe = new Map(((classes as { property_id: string; ruido_classe: Property["ruidoClasse"] }[] | null) ?? []).map((r) => [r.property_id, r.ruido_classe]));
    const isolado = new Set(((ruido as { property_id: string; isolamento_acustico: boolean | null }[] | null) ?? []).filter((r) => r.isolamento_acustico === true).map((r) => r.property_id));
    for (const p of list) {
      p.ruidoClasse = classe.get(p.id) ?? p.ruidoClasse ?? null;
      p.isolamentoAcustico = isolado.has(p.id) || p.isolamentoAcustico === true;
    }
  } catch {
    /* sem as tabelas: ninguém tem ruído declarado */
  }
}

/** Prompt 53: datas bloqueadas de hoje em diante (manuais e importadas), para a busca tirar o imóvel nessas datas. */
async function attachBloqueios(supabase: SupabaseLike, list: Property[]): Promise<void> {
  // E1298: a MESMA leitura do calendário público (bloqueios + contratos ativos). Falhou → a lista fica inteira, a
  // /buscar avisa e a equipe recebe o alerta (no máximo 1 por hora).
  const hoje = new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);
  await ocupacaoDaBusca(list, { blocos: supabase, contratos: createAdminClient() }, { hoje, aoFalhar: () => alertarFalhaDaOcupacao() });
}

async function attachPetsRegras(supabase: SupabaseLike, list: Property[]): Promise<void> {
  const comPet = list.filter((p) => p.petsAllowed);
  if (comPet.length === 0) return;
  try {
    const { data } = await supabase.from("properties").select("id, pets_regras").in("id", comPet.map((p) => p.id));
    const porId = new Map(((data as { id: string; pets_regras: unknown }[] | null) ?? []).map((r) => [r.id, r.pets_regras]));
    for (const p of comPet) p.petsRegras = normalizarRegrasPets(porId.get(p.id)) ?? undefined;
  } catch {
    /* sem a coluna, vale o aceite geral */
  }
}

async function attachReviewAggregates(supabase: SupabaseLike, list: Property[]): Promise<void> {
  if (list.length === 0) return;
  try {
    const ids = list.map((p) => p.id);
    const { data } = await supabase
      .from("avaliacoes")
      .select("imovel_id, nota_geral")
      .in("imovel_id", ids)
      .eq("papel_autor", "inquilino")
      .eq("status", "publicada");
    const agg = new Map<string, { soma: number; n: number }>();
    for (const row of ((data as { imovel_id: string; nota_geral: number }[] | null) ?? [])) {
      const cur = agg.get(row.imovel_id) ?? { soma: 0, n: 0 };
      cur.soma += Number(row.nota_geral) || 0;
      cur.n += 1;
      agg.set(row.imovel_id, cur);
    }
    for (const p of list) {
      const a = agg.get(p.id);
      if (a && a.n > 0) {
        p.reviewCount = a.n;
        p.rating = Math.round((a.soma / a.n) * 10) / 10;
      } else {
        // Sem avaliação real → zera (nada de escalar herdado inflando o card).
        p.reviewCount = 0;
        p.rating = 0;
      }
    }
  } catch {
    /* tabela ausente / falha → mantém os escalares */
  }
}

export async function listPropertiesByCity(city: string): Promise<Property[]> {
  const all = await listProperties();
  return all.filter((p) => p.city.toLowerCase() === city.toLowerCase());
}

/**
 * Imóveis do proprietário logado (todos os status — inclui rascunhos), para o
 * painel "Meus imóveis". No modo demonstração, devolve alguns exemplos.
 */
const MSG_IMOVEIS_NAO_CARREGARAM = "Não foi possível carregar os seus imóveis agora.";

/**
 * Auditoria de erros e estados vazios, achado nº 4: com `exigir`, uma falha do banco LANÇA (a tela mostra "Não
 * conseguimos abrir esta tela" com "Tentar de novo") em vez de virar lista vazia — na tela "Meus imóveis", a lista
 * vazia dizia "você ainda não tem imóveis" e levava o dono a cadastrar de novo. Sem `exigir` (contadores, outras
 * telas), segue devolvendo [] como antes.
 */
export async function listMyProperties(opcoes: { exigir?: boolean } = {}): Promise<Property[]> {
  const supabase = await createClient();
  // Modo demonstração (sem Supabase): exemplos para a UI ganhar vida.
  if (!supabase) return SAMPLE_PROPERTIES.slice(0, 3);

  const user = await usuarioDaLeitura(supabase, opcoes);
  if (!user) return [];

  const { data, error } = await supabase
    .from("properties")
    .select(PROPERTY_PUBLIC_COLUMNS)
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false })
          .order("id", { ascending: true });

  if (error && opcoes.exigir) throw new Error(MSG_IMOVEIS_NAO_CARREGARAM);
  if (error || !data) return [];
  const lista = (data as unknown as PropertyRow[]).map(rowToProperty);
  // As fotos vêm de property_photos (sem isso o card ficava sem capa).
  // E416 (retrabalho, 01/11): o nível (Essencial/Conforto/Premium) — Meus anúncios lê ESTA função; o #2064 tinha posto o
  // nível só em listPropertiesDoProprietario, e o cartão daqui nunca recebia o dado.
  // E416 (05/11): os selos da foto também em Meus anúncios — Preço justo e Aceita negociação (antes só o nível).
  await Promise.all([attachCoverPhotos(supabase, lista), attachNivel(supabase, lista), attachRuido(supabase, lista), attachPrecoJusto(supabase, lista), attachNegociacao(supabase, lista)]);
  // E308 (causa raiz, 01/11): foto cujo arquivo já saiu do bucket não vira capa quebrada no card (rascunho ou anúncio).
  const existentes = await arquivosDoDono(createAdminClient(), user.id);
  for (const p of lista) if (p.photos?.length) p.photos = soFotosExistentes(p.photos, existentes);
  // E426 (02/11): rascunho com fotos SÓ no draft_data (sincronização "best-effort" que não gravou property_photos) mostrava
  // o espaço vazio em Meus anúncios, embora tivesse foto real — o Início já caía no draft_data (E308). Mesma regra aqui:
  // a 1ª foto do draft_data cujo arquivo existe. O draft_data vem pela RPC do dono (coluna sensível fora do SELECT).
  // E513 (D-S2-09 A): vale para TODO anúncio sem capa — o pausado cuja linha em property_photos apontava para arquivo
  // apagado ficava sem foto, embora o draft_data tivesse a foto real.
  // Jornadas do Zeus (Z3): o RASCUNHO mostra o total por mês do que o dono preencheu (o draft_data, o mesmo da revisão
  // do assistente), não o das colunas, que só se gravam ao publicar. O publicado e o pausado leem as colunas.
  const semCapa = lista.filter((p) => !(p.photos ?? []).some(ehUrlDeImagem));
  await Promise.all(
    lista
      .filter((p) => semCapa.includes(p) || p.status === "draft")
      .map(async (p) => {
        const { data: priv } = await supabase.rpc("property_private_details", { prop_id: p.id });
        const row = (Array.isArray(priv) ? priv[0] : priv) as { draft_data?: unknown } | null;
        const draft = row?.draft_data && typeof row.draft_data === "object" ? (row.draft_data as Record<string, unknown>) : null;
        if (semCapa.includes(p)) {
          const capa = capaDoDraftData(row?.draft_data ?? null, user.id, existentes);
          if (capa) p.photos = [capa];
        }
        if (p.status === "draft" && draft) Object.assign(p, camposDePrecoDoRascunho(draft));
      }),
  );
  // PROP-2: o pacote de limpeza entra no total do mês (sem ele, o Anúncios mostrava menos que a página do imóvel).
  if (lista.length) {
    const { data: limpezas } = await supabase.from("properties").select("id, limpeza_estadia").in("id", lista.map((p) => p.id));
    const porId = new Map(((limpezas ?? []) as { id: string; limpeza_estadia: unknown }[]).map((l) => [l.id, l.limpeza_estadia]));
    for (const p of lista) p.limpezaEstadia = normalizarLimpezaEstadia(porId.get(p.id)) ?? undefined;
  }
  // E399-C pacote 5: o aviso do Preço justo, só para o dono (chave ligada). Sem leitura, nenhum aviso (a lista segue).
  const adminPj = PRECO_JUSTO_COMPARADOR && lista.length ? createAdminClient() : null;
  if (adminPj) {
    const avisos = await avisosDoMotor(adminPj, lista.map((p) => p.id), new Date()).catch(() => null);
    for (const p of lista) p.avisoPrecoJusto = avisos?.get(p.id) ?? null;
  }
  return lista;
}
