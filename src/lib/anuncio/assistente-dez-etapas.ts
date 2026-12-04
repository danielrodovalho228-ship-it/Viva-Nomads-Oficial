/**
 * Assistente de cadastro em 10 etapas (mockups aprovados em 23/10 20:48, docs/mockups/cadastro-imovel-01..10).
 * CAMPOS-3 (Pista B): o MAPA DE DADOS que as telas da Pista A consomem — que campo do anúncio cada etapa preenche e
 * quais itens da prontidão (src/lib/anuncio/prontidao.ts, a única regra de "pode publicar") ela resolve.
 * A etapa 10 ("Revise e publique") usa `conferenciaAssistente`: a lista de conferência agrupa os itens da prontidão
 * pelas etapas, sem regra nova. Puro: sem banco, sem tela. Detalhes e divergências em docs/specs/assistente-cadastro-dados.md.
 */
import type { Prontidao } from "./prontidao.ts";

export type IdEtapaAssistente =
  | "tipo"
  | "fotos"
  | "endereco"
  | "detalhes"
  | "comodidades"
  | "regras"
  | "descricao"
  | "preco"
  | "disponibilidade"
  | "revisao";

export interface EtapaAssistente {
  n: number;
  id: IdEtapaAssistente;
  titulo: string;
  /** Prefixo do arquivo em docs/mockups (desktop e mobile). */
  mockup: string;
  /** Campos de `Property` (src/lib/types.ts) que a etapa lê e grava. */
  campos: string[];
  /** Chaves dos itens da prontidão que se resolvem nesta etapa. */
  prontidao: string[];
}

export const ETAPAS_ASSISTENTE: readonly EtapaAssistente[] = [
  // E271: as declarações (qualificacao) são respondidas na seção "Declarações do imóvel" do Passo 10, não no Passo 1.
  { n: 1, id: "tipo", titulo: "Tipo do imóvel", mockup: "cadastro-imovel-01-tipo", campos: ["propertyType"], prontidao: [] },
  { n: 2, id: "fotos", titulo: "Fotos", mockup: "cadastro-imovel-02-fotos", campos: ["photos", "videoUrl", "videoArquivo"], prontidao: ["fotos"] },
  {
    n: 3,
    id: "endereco",
    titulo: "Endereço",
    mockup: "cadastro-imovel-03-endereco",
    campos: ["exactAddress", "neighborhood", "city", "state", "lat", "lng"],
    prontidao: ["endereco"],
  },
  { n: 4, id: "detalhes", titulo: "Detalhes", mockup: "cadastro-imovel-04-detalhes", campos: ["bedrooms", "bathrooms", "areaM2", "maxGuests"], prontidao: ["detalhes", "chacara", "sem_internet"] },
  {
    n: 5,
    id: "comodidades",
    titulo: "Comodidades",
    mockup: "cadastro-imovel-05-comodidades",
    campos: ["amenities", "internetMbps", "privacidade", "detalhesAnuncio"],
    prontidao: ["internet", "privacidade", "conforto"],
  },
  {
    n: 6,
    id: "regras",
    titulo: "Regras",
    mockup: "cadastro-imovel-06-regras",
    campos: ["regrasCasa", "petsAllowed", "smokingAllowed", "chegadaEPedido"],
    prontidao: ["tipo_entrada"],
  },
  { n: 7, id: "descricao", titulo: "Título e descrição", mockup: "cadastro-imovel-07-descricao", campos: ["title", "description", "furnished"], prontidao: ["titulo", "descricao"] },
  {
    n: 8,
    id: "preco",
    titulo: "Preço",
    mockup: "cadastro-imovel-08-preco",
    campos: ["monthlyPrice", "condoFee", "utilitiesMode", "utilitiesEstimate", "garantiasAceitas"],
    prontidao: ["preco", "garantia", "consumo"],
  },
  {
    n: 9,
    id: "disponibilidade",
    titulo: "Disponibilidade",
    mockup: "cadastro-imovel-09-disponibilidade",
    campos: ["availableFrom", "availableUntil", "minPeriodDays", "bloqueios"],
    prontidao: ["periodo", "disponibilidade"],
  },
  // E104: quem opera, o documento da operação e o documento do imóvel ficam no cartão "Antes de publicar" da Revisão.
  { n: 10, id: "revisao", titulo: "Revise e publique", mockup: "cadastro-imovel-10-revisao", campos: ["ownershipType"], prontidao: ["operacao", "documento", "sublocacao", "qualificacao", "matricula_atualizada", "foto_repetida", "caucao_pendente"] },
];

/** Etapa onde um item da prontidão se resolve; item desconhecido cai na revisão (nunca some da lista). */
export function etapaDoItemProntidao(chave: string): EtapaAssistente {
  return ETAPAS_ASSISTENTE.find((e) => e.prontidao.includes(chave)) ?? ETAPAS_ASSISTENTE[ETAPAS_ASSISTENTE.length - 1];
}

export interface ItemConferencia {
  /** Etapa do assistente (1..9) que o item representa. */
  etapa: number;
  id: IdEtapaAssistente;
  rotulo: string;
  ok: boolean;
  /** O que falta, nas palavras da prontidão (vazio quando ok). */
  faltam: string[];
  /** E258: o que o "feito" quer dizer quando um campo opcional ficou vazio (ex.: sem CEP; sem data de início). */
  nota?: string;
}

/** E258 (a): o CEP não segura a publicação (rua, bairro e cidade bastam), mas sem ele a busca do "por perto" não roda. */
export const NOTA_ENDERECO_SEM_CEP = "Sem CEP: o “O que tem por perto” fica de fora do anúncio.";
/**
 * E258 (b) / E616: sem data de início, a lista NÃO afirma "Disponível agora" pelo dono (ele não disse isso): diz que a
 * data não foi informada, o que o anúncio vai mostrar e onde mudar.
 */
export const NOTA_SEM_DATA_INICIO = "Data de início não informada: o anúncio vai mostrar “Disponível agora”. Se o imóvel só fica livre depois, informe a data no Passo 9.";

/** Os campos opcionais que a lista de conferência explica (o resto vem da prontidão). */
export interface ContextoConferencia {
  /** CEP com 8 dígitos preenchido no Passo 3. */
  cepOk?: boolean;
  /** "Disponível a partir de" já no formato da tela (dd/mm/aaaa) — vazio = disponível agora. */
  disponivelDesde?: string;
}

/**
 * Lista de conferência da etapa 10. Uma linha por etapa 1..9 que tem item obrigatório nesta prontidão (no mockup:
 * Fotos, Endereço, Detalhes, Comodidades, Regras, Preço, Disponibilidade; "Tipo" e "Título e descrição" entram quando
 * têm obrigatório — a descrição é obrigatória para publicar, mesmo fora da lista do mockup). As etapas sem obrigatório
 * (ex.: Regras sem o tipo de entrada pendente) aparecem como feitas: o que nelas é opcional não segura a publicação.
 * `podePublicar` é o da prontidão; os itens da etapa 10 (documento, autorização, declarações) vão em `pendentesNaRevisao`
 * — E271: a tela não os repete na lista; cada um aparece uma vez, na sua seção de "Antes de publicar".
 */
export function conferenciaAssistente(p: Prontidao, ctx?: ContextoConferencia): {
  itens: ItemConferencia[];
  pendentesNaRevisao: string[];
  podePublicar: boolean;
} {
  const porEtapa = new Map<number, { ok: boolean; faltam: string[] }>();
  const pendentesNaRevisao: string[] = [];
  for (const item of p.obrigatorios) {
    const e = etapaDoItemProntidao(item.key);
    const texto = item.detalhe ? `${item.label} (${item.detalhe})` : item.label;
    if (e.id === "revisao") {
      if (!item.ok) pendentesNaRevisao.push(texto);
      continue;
    }
    const atual = porEtapa.get(e.n) ?? { ok: true, faltam: [] };
    if (!item.ok) {
      atual.ok = false;
      atual.faltam.push(texto);
    }
    porEtapa.set(e.n, atual);
  }
  const SEMPRE = new Set<IdEtapaAssistente>(["fotos", "endereco", "detalhes", "comodidades", "regras", "preco", "disponibilidade"]);
  const itens: ItemConferencia[] = [];
  for (const e of ETAPAS_ASSISTENTE) {
    if (e.id === "revisao") continue;
    const estado = porEtapa.get(e.n);
    if (!estado && !SEMPRE.has(e.id)) continue;
    const ok = estado?.ok ?? true;
    const item: ItemConferencia = { etapa: e.n, id: e.id, rotulo: e.titulo, ok, faltam: estado?.faltam ?? [] };
    if (ok && ctx && e.id === "endereco" && !ctx.cepOk) item.nota = NOTA_ENDERECO_SEM_CEP;
    if (ok && ctx && e.id === "disponibilidade") item.nota = ctx.disponivelDesde?.trim() ? `Disponível a partir de ${ctx.disponivelDesde.trim()}.` : NOTA_SEM_DATA_INICIO;
    itens.push(item);
  }
  return { itens, pendentesNaRevisao, podePublicar: p.podePublicar };
}

/**
 * E260 (b) + E271: quantas pendências seguram a publicação. E598: conta ITENS, não linhas — os "Falta: …" de cada passo
 * + as pendências do Passo 10 —, que são os mesmos itens do "Falta para publicar" do cartão de Meus imóveis (um passo
 * com dois itens faltando conta 2).
 */
export function faltamNaConferencia(c: { itens: ItemConferencia[]; pendentesNaRevisao: string[] }): number {
  return c.itens.reduce((n, i) => n + (i.ok ? 0 : Math.max(1, i.faltam.length)), 0) + c.pendentesNaRevisao.length;
}
