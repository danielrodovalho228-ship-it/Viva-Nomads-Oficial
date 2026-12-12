/*
  Folha de filtros da /buscar (ordem 314f764e; Prompt 40: celular de baixo para
  cima, computador na lateral) — PURO. A folha edita um RASCUNHO; "Mostrar N
  imóveis" conta com o rascunho e só ao aplicar a lista muda. Uma regra só para
  a contagem e para a lista (os mesmos campos que a /buscar já filtra e lê da URL).
  Só campos que existem no banco; sem escolha = filtro desligado (nunca
  "Qualquer", "Ambos", "Indiferente" ou "Tanto faz" como opção).
*/
import { NIVEIS, type Nivel, type NivelOuAdequacao } from "../../config/niveis.ts";
import { nivelAoMenos } from "../niveis/regras.ts";
import { passaNiveis, rotuloFiltroNiveis, rotuloFiltroNivel } from "./filtro-nivel.ts";
import { ROTULO_COMODIDADE, comodidadesValidas, passaComodidades, type ComodidadeAntiga, type ComodidadeFiltro } from "./filtro-comodidades.ts";
import { aceitaPorte, type PortePet, type RegrasPets } from "../anuncio/pets-regras.ts";
import { PROPERTY_TYPES } from "../amenities.ts";
import { passaBloqueios, passaEntrada } from "./datas-flexiveis.ts";
import { estadiaConferida } from "./ocupacao-busca.ts";
import { filtroInternetLigado, informadaNaoMedida, passaInternet, rotuloFiltroInternet, velocidadeDesconhecida, type ImovelComInternet } from "./filtro-internet.ts";
import { calcularTudoIncluido, type CamposTotalMes } from "../precos.ts";
import { totalDoCartao } from "../cartao-modelo.ts";
import { cabeNoPrazo } from "../pedidos/prazo.ts";
import type { LimpezaEstadia } from "../anuncio/limpeza-estadia.ts";
import { ROTULO_CONTAS_INCLUIDAS, ROTULO_SILENCIOSO, ambienteSilencioso, contasIncluidas, type ImovelSilencio } from "./filtros-pacote1.ts";
import { ROTULO_ACESSIBILIDADE, passaAcessibilidade } from "./filtro-acessibilidade.ts";
import type { ItemChecklist } from "../selos-estrutura.ts";

export interface FiltrosPainel {
  maxPrice: number; // 0 = qualquer
  /** E1395 (mockup aprovado do E1390): o "5.000+" — total por mês A PARTIR de N (`?precomin=`); 0 = qualquer. */
  minPrice?: number;
  minBedrooms: number; // 0 = qualquer
  /** E1390: banheiros a partir de N (`?banheiros=`); 0 = qualquer. */
  minBathrooms?: number;
  /** E1390: "Studio" na barra de quartos (`?studio=1`) — sem quarto separado ou do tipo Studio / kitnet. */
  studioOnly?: boolean;
  /** E1390: "Número exato" dos Quartos (`?exato=1`): quartos IGUAIS ao escolhido (sozinho não filtra). */
  numeroExato?: boolean;
  /** E1390 (mockup aprovado, Pista 3): o "Número exato" dos Banheiros (`?exatob=1`), independente do dos Quartos. */
  exatoBanheiros?: boolean;
  /** E1390: itens de acessibilidade informados pelo proprietário (`?acess=`); precisa ter todos. */
  acessibilidade?: ItemChecklist[];
  petsOnly: boolean;
  /** Porte do pet ("" = qualquer); só vale com "Aceita pets" ligado. */
  petPorte: PortePet | "";
  homeOfficeOnly: boolean;
  readyToLiveOnly: boolean;
  /** Garagem, máquina de lavar (ordem 583d2e71): precisa ter todas. A antiga "wifi" é ignorada (Adendo 3, E39). */
  comodidades: (ComodidadeFiltro | ComodidadeAntiga)[];
  /** Estadia (dias): 60 = 1–2 meses, 120 = 3–4, 180 = 5–6; 0 = desligado. Compara com min_period_days e max_period_days. */
  periodo: number;
  /** Tipo do imóvel (property_type, chave de PROPERTY_TYPES); "" = desligado. */
  tipo: string;
  /** Garantia aceita ("caucao" | "seguro_fianca" | chaves antigas); "" = desligado. */
  garantia: string;
  /**
   * E574: só imóveis cujo dono é PJ/MEI e DECLAROU emitir nota fiscal da locação (`?nota=1`). Selo de confiança sobre
   * a declaração do dono — a Viva não promete documento de terceiro. (Antes lia properties.issues_invoice.)
   */
  notaOnly: boolean;
  /**
   * @deprecated Adendo 3 (E43): saiu do painel, da /buscar e da URL — `?seguro=1` (URL e buscas salvas) vira
   * `garantia=seguro_fianca` no parser (seguroDaUrlLegada). Nada mais liga este campo; ele só sobrevive como APELIDO da
   * garantia "Seguro-fiança" (mesmo critério, conta 1 junto com ela) até o teste de estilo da Pista A largar o campo.
   */
  seguroOnly?: boolean;
  /** Só imóveis com gestor profissional (sublocação autorizada). */
  gestorOnly: boolean;
  /** E439: só quem aceita negociar (properties.negociacao.aceita; `?negocia=1`). */
  negociaOnly?: boolean;
  /** Filtros pacote 1: "Ambiente silencioso" (`?silencioso=1`; regra em filtros-pacote1.ts). */
  silenciosoOnly?: boolean;
  /** Filtros pacote 1: "Contas incluídas" (`?contas=1`; a mesma regra do aviso AVISO_TUDO_INCLUIDO do cartão). */
  contasOnly?: boolean;
  /**
   * E572/E580: só imóveis com o selo "Preço justo" (`?precojusto=1`). Lê o MESMO campo do selo do card
   * (Property.precoJusto), sem chave: com PRECO_JUSTO_COMPARADOR desligada o selo vem da coluna (0130/0277).
   */
  precoJustoOnly?: boolean;
  /** Prompt 57, fase 2: download MEDIDO mínimo (50 | 100 | 300); 0 = desligado. */
  internetMin: number;
  /** "Só com internet medida" (dentro de "Para trabalhar de casa"). */
  soInternetMedida: boolean;
  /** Prompt 55 B2: data de entrada da busca (yyyy-mm-dd; "" = sem data). A folha não edita a data, só a flexibilidade. */
  entrada: string;
  /** "Datas flexíveis": aceita disponibilidade até FOLGA_DATAS_FLEXIVEIS_DIAS depois da entrada. */
  datasFlexiveis: boolean;
  /** Adendo 59.1: "a partir de" Conforto/Premium (`?nivel=`); "" = desligado. */
  nivelMin?: Nivel | "";
  /** E573: níveis EXATOS escolhidos (`?niveis=`); vazio = desligado. Sem nível definido, o anúncio não entra. */
  niveis?: Nivel[];
}

export const FILTROS_PAINEL_VAZIOS: FiltrosPainel = {
  maxPrice: 0,
  minBedrooms: 0,
  minBathrooms: 0,
  studioOnly: false,
  numeroExato: false,
  exatoBanheiros: false,
  acessibilidade: [],
  petsOnly: false,
  petPorte: "",
  homeOfficeOnly: false,
  readyToLiveOnly: false,
  comodidades: [],
  periodo: 0,
  tipo: "",
  garantia: "",
  notaOnly: false,
  gestorOnly: false,
  negociaOnly: false,
  silenciosoOnly: false,
  contasOnly: false,
  precoJustoOnly: false,
  internetMin: 0,
  soInternetMedida: false,
  entrada: "",
  datasFlexiveis: false,
  nivelMin: "",
  niveis: [],
};

export const ROTULO_PORTE_CURTO: Record<PortePet, string> = { P: "pequeno", M: "médio", G: "grande" };
export const OPCOES_PORTE_PET: { valor: PortePet; rotulo: string }[] = [
  { valor: "P", rotulo: "Pequeno (até 10 kg)" },
  { valor: "M", rotulo: "Médio (até 25 kg)" },
  { valor: "G", rotulo: "Grande (acima de 25 kg)" },
];

export const OPCOES_PRECO: { valor: number; rotulo: string }[] = [
  { valor: 2500, rotulo: "Até R$ 2.500" },
  { valor: 3500, rotulo: "Até R$ 3.500" },
  { valor: 5000, rotulo: "Até R$ 5.000" },
];

/**
 * E1395 (MOCKUP-E1390, passo 4): a barra segmentada do Preço — "Até 2.500 | 3.500 | 5.000 | 5.000+". Os três primeiros são o
 * teto (`maxPrice`, os mesmos valores de OPCOES_PRECO); o último é o mínimo de 5 mil (`minPrice`). Um exclui o outro.
 */
export const PRECO_MINIMO_TOPO = 5000;
export const SEGMENTOS_PRECO: { rotulo: string; max?: number; min?: number }[] = [
  { rotulo: "Até 2.500", max: 2500 },
  { rotulo: "3.500", max: 3500 },
  { rotulo: "5.000", max: 5000 },
  { rotulo: "5.000+", min: PRECO_MINIMO_TOPO },
];
/**
 * O rótulo do preço escolhido, na pílula e no resumo: o teto ("Até R$ 3.500"), o mínimo ("R$ 5.000+") ou, com os dois
 * (E1406: um intervalo que chegou pelo URL), "R$ 2.500 a R$ 3.500".
 */
export function rotuloPrecoEscolhido(f: Pick<FiltrosPainel, "maxPrice" | "minPrice">): string | null {
  if (f.minPrice && f.maxPrice) return `R$ ${f.minPrice.toLocaleString("pt-BR")} a R$ ${f.maxPrice.toLocaleString("pt-BR")}`;
  if (f.minPrice) return `R$ ${f.minPrice.toLocaleString("pt-BR")}+`;
  if (f.maxPrice) return OPCOES_PRECO.find((o) => o.valor === f.maxPrice)?.rotulo ?? `Até R$ ${f.maxPrice.toLocaleString("pt-BR")}`;
  return null;
}

/** E1406: o preço vale entre R$ 300 e R$ 50.000 (a mesma faixa de antes para o teto). */
const precoValido = (v: number) => v >= 300 && v <= 50000;

/**
 * E1406 (Pista 3, ordem 2358): o preço do URL — `?preco=` (ou `?orcamento=`, o do herói) é o teto, `?precomin=` o mínimo.
 * Os dois juntos sobrevivem (antes o mínimo caía sempre que havia teto). Mínimo acima do teto é contradição: fica o teto,
 * como a leitura de antes.
 */
export function precoDaUrl(sp: URLSearchParams): { maxPrice: number; minPrice: number } {
  const num = (k: string) => Number(sp.get(k)) || 0;
  const teto = num("orcamento") || num("preco");
  const maxPrice = precoValido(teto) ? teto : 0;
  const minimo = num("precomin");
  const minPrice = precoValido(minimo) && !(maxPrice && minimo > maxPrice) ? minimo : 0;
  return { maxPrice, minPrice };
}

/**
 * E1407 (Pista 3): o "Orçamento mensal" da folha Buscar tem as MESMAS opções da barra do Preço da folha Filtros
 * (SEGMENTOS_PRECO, com o 5.000+) e escreve os DOIS campos do mesmo estado — escolher um teto apaga o mínimo e vice-versa.
 * Antes ela só conhecia o teto: o 5.000+ escolhido na outra folha aparecia como "Qualquer orçamento" e ficava escondido.
 */
export const OPCOES_ORCAMENTO: { valor: string; rotulo: string; maxPrice: number; minPrice: number }[] = SEGMENTOS_PRECO.map((s) => {
  const maxPrice = s.max ?? 0;
  const minPrice = s.min ?? 0;
  return { valor: minPrice ? `min-${minPrice}` : `max-${maxPrice}`, rotulo: rotuloPrecoEscolhido({ maxPrice, minPrice })!, maxPrice, minPrice };
});

/** O valor do "Orçamento mensal" para o estado: a opção igual, "faixa-<min>-<max>" (um intervalo do URL) ou "" (qualquer). */
export function valorDoOrcamento(f: Pick<FiltrosPainel, "maxPrice" | "minPrice">): string {
  const max = f.maxPrice || 0;
  const min = f.minPrice || 0;
  if (!max && !min) return "";
  // Os valores das opções seguem o mesmo formato ("min-5000", "max-2500"): a opção igual sai daqui sem procurar.
  if (min && max) return `faixa-${min}-${max}`;
  return min ? `min-${min}` : `max-${max}`;
}

/** O inverso: o valor escolhido no "Orçamento mensal" vira os dois campos do estado. */
export function orcamentoDoValor(valor: string): { maxPrice: number; minPrice: number } {
  const faixa = /^faixa-(\d+)-(\d+)$/.exec(valor);
  if (faixa) return { minPrice: Number(faixa[1]), maxPrice: Number(faixa[2]) };
  const um = /^(min|max)-(\d+)$/.exec(valor);
  if (!um) return { maxPrice: 0, minPrice: 0 };
  return um[1] === "min" ? { maxPrice: 0, minPrice: Number(um[2]) } : { maxPrice: Number(um[2]), minPrice: 0 };
}

/** E1390: as barras da folha (FF) — Quartos (Studio, 1+ a 5+) e Banheiros (1+ a 5+). */
export const OPCOES_QUARTOS: { valor: number; rotulo: string }[] = [1, 2, 3, 4, 5].map((valor) => ({ valor, rotulo: `${valor}+` }));
export const OPCOES_BANHEIROS: { valor: number; rotulo: string }[] = [1, 2, 3, 4, 5].map((valor) => ({ valor, rotulo: `${valor}+` }));
const NUMEROS_VALIDOS = new Set([1, 2, 3, 4, 5]);

/** E1390: `?quartos=1..5`, `?studio=1`, `?banheiros=1..5`, `?exato=1`, `?exatob=1` (a /buscar e o alerta leem por aqui). */
export function quartosBanheirosDaUrl(sp: URLSearchParams): Pick<FiltrosPainel, "minBedrooms"> & Required<Pick<FiltrosPainel, "studioOnly" | "minBathrooms" | "numeroExato" | "exatoBanheiros">> {
  const n = (k: string) => {
    const v = Number(sp.get(k));
    return NUMEROS_VALIDOS.has(v) ? v : 0;
  };
  const studioOnly = sp.get("studio") === "1";
  return { minBedrooms: studioOnly ? 0 : n("quartos"), studioOnly, minBathrooms: n("banheiros"), numeroExato: sp.get("exato") === "1", exatoBanheiros: sp.get("exatob") === "1" };
}

/**
 * E1390: o que a pílula "Quartos e banheiros" mostra quando há escolha ("2+ quartos · 1+ banh."); null = o rótulo. Sem o
 * "+" no grupo com "Número exato" (cada grupo tem o seu, no mockup aprovado).
 */
export function valorQuartos(f: FiltrosPainel): string | null {
  const q = f.studioOnly ? "Studio" : f.minBedrooms ? `${f.minBedrooms}${f.numeroExato ? "" : "+"} ${f.minBedrooms === 1 ? "quarto" : "quartos"}` : null;
  const b = f.minBathrooms ? `${f.minBathrooms}${f.exatoBanheiros ? "" : "+"} banh.` : null;
  return [q, b].filter(Boolean).join(" · ") || null;
}

/** E1390: quantidade (quartos ou banheiros) que passa — "a partir de" ou, com "Número exato", igual. */
function passaQuantidade(tem: number | undefined, pedido: number | undefined, exato: boolean | undefined): boolean {
  if (!pedido) return true;
  const t = tem ?? 0;
  return exato ? t === pedido : t >= pedido;
}

/** Estadia (os mesmos valores do `?periodo=` da URL). */
export const OPCOES_ESTADIA: { valor: number; rotulo: string }[] = [
  { valor: 60, rotulo: "1–2 meses" },
  { valor: 120, rotulo: "3–4 meses" },
  { valor: 180, rotulo: "5–6 meses" },
];

/** Tipos do imóvel com os rótulos que o anúncio já usa (src/lib/amenities.ts). */
export const OPCOES_TIPO: { valor: string; rotulo: string }[] = PROPERTY_TYPES.map((t) => ({ valor: t.value, rotulo: t.label }));

/** Normaliza o tipo do imóvel (chave canônica ou rótulo legado, ex. "Apartamento") para a chave. */
export function tipoCanonico(pt: string): string {
  const low = (pt ?? "").toLowerCase();
  if (PROPERTY_TYPES.some((t) => t.value === low)) return low;
  const m = PROPERTY_TYPES.find((t) => t.label.toLowerCase() === low || t.label.toLowerCase().startsWith(low));
  return m?.value ?? low;
}

/**
 * "Quanto tempo você quer ficar?" (M10, ORDEM-DUET-2376): o anúncio aparece se o mínimo dele for ≤ X e o máximo ≥ X —
 * a MESMA regra do emparelhamento dos pedidos (cabeNoPrazo; r5 de compatibilidade_pedidos). Antes, o máximo tinha uma
 * folga de 30 dias (um anúncio de até 90 dias aparecia para 3–4 meses).
 */
export function cabeNaEstadia(p: { minPeriodDays?: number | null; maxPeriodDays?: number | null }, periodo: number): boolean {
  if (!periodo) return true;
  return cabeNoPrazo({ minDias: p.minPeriodDays, maxDias: p.maxPeriodDays }, periodo);
}

type ImovelFiltravel = ImovelComInternet & ImovelSilencio & {
  /** Disponível a partir de (yyyy-mm-dd); sem ela, a data de entrada não tira o imóvel. */
  availableFrom?: string | null;
  /** Prompt 53: datas bloqueadas de hoje em diante (do dono ou importadas). */
  bloqueios?: { inicio: string; fim: string }[];
  /** E1298: false quando a leitura da ocupação falhou (o filtro de datas não tira o imóvel). */
  ocupacaoConferida?: boolean;
  monthlyPrice: number;
  /** Total do mês anunciado no cartão; sem ele, a mesma conta do cartão (aluguel + condomínio + contas + limpeza). */
  totalMes?: number;
  condoFee?: number;
  utilitiesMode?: string;
  utilitiesEstimate?: number;
  limpezaEstadia?: LimpezaEstadia | null;
  bedrooms: number;
  /** E1390: banheiros do anúncio (sem o dado = 0, não passa num filtro de banheiros). */
  bathrooms?: number;
  /** E1390: itens de acessibilidade marcados pelo proprietário (imovel_estrutura). */
  acessibilidade?: string[];
  petsAllowed?: boolean;
  petsRegras?: RegrasPets | null;
  tagHomeOffice: boolean;
  readyToLiveBadge?: boolean;
  amenities?: string[];
  comodidadesFiltro?: string[];
  parkingSpots?: number;
  minPeriodDays?: number;
  maxPeriodDays?: number | null;
  propertyType?: string;
  garantiasAceitas?: string[];
  acceptsInsurance?: boolean;
  issuesInvoice?: boolean;
  /** E574: dono PJ/MEI que declarou emitir nota fiscal da locação (calculado no servidor). */
  emiteNotaDono?: boolean;
  ownershipType?: string;
  subleaseAuthorized?: boolean;
  /** Adendo 59.1: nível gravado pelo servidor (elo mais fraco). */
  nivel?: NivelOuAdequacao | null;
  /** E439: negociação pública do dono (só o `aceita` pesa no filtro). Sem dado = não negocia. */
  negociacao?: { aceita: boolean } | null;
  /** E572/E580: o selo "Preço justo" do card (coluna sem a chave; motor E399-C com ela). Sem dado = sem selo. */
  precoJusto?: boolean;
};

/** E572/E580: o filtro "Preço justo" está escolhido? (Sem chave: o filtro segue o selo que o card mostra.) */
export function filtroPrecoJustoLigado(f: Pick<FiltrosPainel, "precoJustoOnly">): boolean {
  return f.precoJustoOnly === true;
}

/** E572/E580: o imóvel passa no filtro "Preço justo"? Filtro não escolhido não tira ninguém. */
export function passaPrecoJusto(p: Pick<ImovelFiltravel, "precoJusto">, f: Pick<FiltrosPainel, "precoJustoOnly">): boolean {
  return !filtroPrecoJustoLigado(f) || p.precoJusto === true;
}

/** Rótulo curto das garantias do filtro (resumo do topo). */
const ROTULO_GARANTIA: Record<string, string> = {
  caucao: "Caução",
  caucao_avista: "Caução à vista",
  caucao_parcelada: "Caução", // ORDEM-DUET-2124: link antigo (?garantia=caucao_parcelada) diz só "Caução".
  titulo: "Título de capitalização",
  seguro_fianca: "Seguro-fiança",
};

/**
 * O imóvel aceita a garantia pedida? "caucao" (filtro público unificado) casa qualquer modalidade de caução. Regra ÚNICA
 * da busca e dos alertas (alerta-busca.ts importa daqui).
 */
export function aceitaGarantia(p: { garantiasAceitas?: string[]; acceptsInsurance?: boolean }, g: string): boolean {
  if (!g) return true;
  const arr = p.garantiasAceitas ?? [];
  if (g === "seguro_fianca") return arr.includes("seguro_fianca") || !!p.acceptsInsurance;
  if (g === "caucao") return arr.some((x) => x === "caucao" || x.startsWith("caucao_"));
  // E1322: a caução parcelada saiu — o fechamento regista a forma, mas nenhuma cobrança a cumpre; o filtro não a casa.
  if (g === "caucao_parcelada") return false;
  return arr.includes(g); // caucao_avista | titulo
}

/**
 * Preço que a busca compara e mostra: o TOTAL do mês do cartão (ordem 826719b1, D1; FILTROS-1, E20). Antes, sem
 * `totalMes`, comparava o aluguel base (2.850) e o cartão mostrava o total (3.070): "Até R$ 3.000" deixava passar um
 * imóvel de R$ 3.070. Agora é a MESMA conta do cartão (calcularTudoIncluido).
 */
export function precoDeBusca(p: {
  monthlyPrice: number;
  totalMes?: number;
  condoFee?: number;
  utilitiesMode?: string;
  utilitiesEstimate?: number;
  limpezaEstadia?: LimpezaEstadia | null;
}): number {
  if (p.totalMes && p.totalMes > 0) return p.totalMes;
  return calcularTudoIncluido({
    monthlyPrice: p.monthlyPrice,
    condoFee: p.condoFee,
    utilitiesMode: p.utilitiesMode,
    utilitiesEstimate: p.utilitiesEstimate,
    limpezaEstadia: p.limpezaEstadia ?? undefined,
  } as CamposTotalMes).total;
}

/**
 * E1413 (Pista 3): "Menor preço" e "Maior preço" ordenam pelo MESMO número que o cartão mostra — o total do cartão
 * (totalDoCartao: o total por mês × a duração da busca, ou × a estadia mínima do anúncio quando a busca não tem duração).
 * Antes ordenavam pelo valor mensal e o cartão mostrava o total da estadia: a lista parecia fora de ordem.
 * `meses` é o MESMO que a busca passa ao cartão (periodMonths).
 */
export function precoDeOrdem(p: Parameters<typeof totalDoCartao>[0], meses: number | undefined): number {
  return totalDoCartao(p, meses).valor;
}

/** O imóvel passa nos filtros do painel? `agora` só pesa na validade da medição de internet. */
export function passaNoPainel(p: ImovelFiltravel, f: FiltrosPainel, agora: Date = new Date()): boolean {
  if (f.maxPrice && precoDeBusca(p) > f.maxPrice) return false;
  if (f.minPrice && precoDeBusca(p) < f.minPrice) return false;
  if (f.studioOnly && !(p.bedrooms === 0 || tipoCanonico(p.propertyType ?? "") === "studio")) return false;
  if (!f.studioOnly && !passaQuantidade(p.bedrooms, f.minBedrooms, f.numeroExato)) return false;
  if (!passaQuantidade(p.bathrooms, f.minBathrooms, f.exatoBanheiros)) return false;
  if (!passaAcessibilidade(p, f.acessibilidade)) return false;
  if (f.petsOnly && !p.petsAllowed) return false;
  if (f.petsOnly && f.petPorte && !aceitaPorte(p.petsAllowed, p.petsRegras, f.petPorte)) return false;
  if (f.homeOfficeOnly && !p.tagHomeOffice) return false;
  if (f.readyToLiveOnly && !p.readyToLiveBadge) return false;
  if (!passaComodidades(p, f.comodidades)) return false;
  if (f.periodo && !cabeNaEstadia(p, f.periodo)) return false;
  if (!passaEntrada(p.availableFrom, f.entrada, f.datasFlexiveis)) return false;
  // A faixa "1–2 meses" (60) começa em 30 dias: o bloqueio tira o imóvel só se nem a estadia mais curta da faixa cabe.
  // E1298: a estadia mais curta é também a do anúncio (o mínimo dele); ocupação não conferida (leitura falhou) não tira
  // ninguém por palpite — a /buscar avisa.
  if (p.ocupacaoConferida !== false && !passaBloqueios(p.bloqueios, f.entrada, f.datasFlexiveis, estadiaConferida(p, f.periodo))) return false;
  if (f.tipo && tipoCanonico(p.propertyType ?? "") !== f.tipo) return false;
  if (f.garantia && !aceitaGarantia(p, f.garantia)) return false;
  if (f.notaOnly && p.emiteNotaDono !== true) return false;
  // Apelido legado da garantia "Seguro-fiança" (ver seguroOnly): o MESMO critério, nunca um segundo filtro.
  if (f.seguroOnly && !aceitaGarantia(p, "seguro_fianca")) return false;
  if (f.gestorOnly && !(p.ownershipType !== "own" && p.subleaseAuthorized)) return false;
  if (f.negociaOnly && p.negociacao?.aceita !== true) return false;
  if (f.silenciosoOnly && !ambienteSilencioso(p)) return false;
  if (f.contasOnly && !contasIncluidas(p)) return false;
  if (!passaPrecoJusto(p, f)) return false;
  if (!passaInternet(p, f, agora)) return false;
  if (f.nivelMin && !nivelAoMenos(p.nivel, f.nivelMin)) return false;
  if (!passaNiveis(p.nivel, f.niveis)) return false;
  return true;
}

/**
 * E573: o contador de cada opção do grupo "Nível" — quantos anúncios da lista passam em TODOS os outros filtros e têm
 * exatamente aquele nível (o mesmo padrão "· N" dos demais filtros: a contagem já considera o resto do painel).
 */
export function contagensPorNivel(lista: readonly ImovelFiltravel[], f: FiltrosPainel, agora: Date = new Date()): Record<Nivel, number> {
  const out = Object.fromEntries(NIVEIS.map((v) => [v, 0])) as Record<Nivel, number>;
  for (const v of NIVEIS) {
    const so = { ...f, niveis: [v] };
    out[v] = lista.filter((p) => passaNoPainel(p, so, agora)).length;
  }
  return out;
}

/**
 * Prompt 57, fase 2: os que ficam de fora SÓ por não ter medição válida e têm internet informada no valor escolhido —
 * a linha "Mais N imóveis com internet informada, mas não medida". Filtro de internet desligado → nenhum.
 */
export function naoMedidosDoPainel<T extends ImovelFiltravel>(lista: readonly T[], f: FiltrosPainel, agora: Date = new Date()): T[] {
  if (!filtroInternetLigado(f)) return [];
  const semInternet: FiltrosPainel = { ...f, internetMin: 0, soInternetMedida: false };
  return lista.filter((p) => passaNoPainel(p, semInternet, agora) && informadaNaoMedida(p, f, agora));
}

/**
 * E1078: os que ficam de fora SÓ por não ter velocidade nenhuma (nem medida nem informada) — a linha "Velocidade
 * desconhecida: N imóveis". Filtro desligado → nenhum.
 */
export function desconhecidosDoPainel<T extends ImovelFiltravel>(lista: readonly T[], f: FiltrosPainel, agora: Date = new Date()): T[] {
  if (!filtroInternetLigado(f)) return [];
  const semInternet: FiltrosPainel = { ...f, internetMin: 0, soInternetMedida: false };
  return lista.filter((p) => passaNoPainel(p, semInternet, agora) && velocidadeDesconhecida(p, f, agora));
}

/**
 * Adendo 3 (E43): o atalho antigo `?seguro=1` (URL, alerta e busca salva) vira a garantia "Seguro-fiança". Uma garantia
 * já escolhida vence (é a escolha mais nova). Devolve a garantia que vale.
 */
export function seguroDaUrlLegada(garantia: string | null | undefined, seguro: string | null | undefined): string {
  if (garantia) return garantia;
  return seguro === "1" ? "seguro_fianca" : "";
}

/** Quantos filtros do painel estão ligados (o número no botão "Filtros"). */
export function contarFiltrosPainel(f: FiltrosPainel): number {
  return (
    (f.maxPrice || f.minPrice ? 1 : 0) +
    (f.minBedrooms || f.studioOnly ? 1 : 0) +
    (f.minBathrooms ? 1 : 0) +
    (f.acessibilidade?.length ?? 0) +
    (f.periodo ? 1 : 0) +
    (f.tipo ? 1 : 0) +
    // Seguro-fiança conta 1, venha da garantia ou do apelido legado seguroOnly.
    (f.garantia || f.seguroOnly ? 1 : 0) +
    (filtroInternetLigado(f) ? 1 : 0) +
    // A data de entrada conta fora da folha (chip "Entrada …"); aqui só a flexibilidade, e só com data.
    (f.entrada && f.datasFlexiveis ? 1 : 0) +
    (f.nivelMin ? 1 : 0) +
    (f.niveis?.length ? 1 : 0) +
    (filtroPrecoJustoLigado(f) ? 1 : 0) +
    // Adendo 3 (E43): "Pronto para Morar" é um estado só (readyToLiveOnly) — atalho e chip contam 1.
    [f.petsOnly, f.homeOfficeOnly, f.readyToLiveOnly, f.notaOnly, f.gestorOnly, f.negociaOnly, f.silenciosoOnly, f.contasOnly].filter(Boolean).length +
    comodidadesValidas(f.comodidades).length
  );
}

/** Texto do botão de aplicar: "Mostrar 1 imóvel" / "Mostrar 12 imóveis" / "Nenhum imóvel com esses filtros". */
export function rotuloMostrar(n: number): string {
  if (n === 0) return "Nenhum imóvel com esses filtros";
  return `Mostrar ${n} ${n === 1 ? "imóvel" : "imóveis"}`;
}

/** Resumo curto da busca no topo do celular: "Até R$ 3.500 · 2+ quartos · Aceita pets". */
export function resumoFiltros(f: FiltrosPainel): string {
  const partes: string[] = [];
  const preco = rotuloPrecoEscolhido(f);
  if (preco) partes.push(preco);
  const maisQ = f.numeroExato ? "" : "+";
  const maisB = f.exatoBanheiros ? "" : "+";
  if (f.studioOnly) partes.push("Studio");
  else if (f.minBedrooms) partes.push(`${f.minBedrooms}${maisQ} ${f.minBedrooms === 1 ? "quarto" : "quartos"}`);
  if (f.minBathrooms) partes.push(`${f.minBathrooms}${maisB} ${f.minBathrooms === 1 ? "banheiro" : "banheiros"}`);
  for (const a of f.acessibilidade ?? []) partes.push(ROTULO_ACESSIBILIDADE[a]);
  if (f.periodo) partes.push(OPCOES_ESTADIA.find((o) => o.valor === f.periodo)?.rotulo ?? "Estadia");
  if (f.entrada && f.datasFlexiveis) partes.push("Datas flexíveis");
  if (f.tipo) partes.push(OPCOES_TIPO.find((o) => o.valor === f.tipo)?.rotulo ?? f.tipo);
  if (f.petsOnly) partes.push("Aceita pets");
  if (f.petsOnly && f.petPorte) partes.push(`pet ${ROTULO_PORTE_CURTO[f.petPorte]}`);
  if (f.homeOfficeOnly) partes.push("Trabalhar de casa");
  const internet = rotuloFiltroInternet(f);
  if (internet) partes.push(internet);
  if (f.readyToLiveOnly) partes.push("Pronto para Morar");
  const nivel = rotuloFiltroNivel(f.nivelMin);
  if (nivel) partes.push(nivel);
  const niveis = rotuloFiltroNiveis(f.niveis);
  if (niveis) partes.push(niveis);
  for (const c of comodidadesValidas(f.comodidades)) partes.push(ROTULO_COMODIDADE[c]);
  if (f.garantia) partes.push(ROTULO_GARANTIA[f.garantia] ?? "Garantia");
  else if (f.seguroOnly) partes.push(ROTULO_GARANTIA.seguro_fianca);
  if (f.notaOnly) partes.push("Emite nota fiscal");
  if (f.gestorOnly) partes.push("Gestor profissional");
  if (f.negociaOnly) partes.push("Aceita negociação");
  if (f.silenciosoOnly) partes.push(ROTULO_SILENCIOSO);
  if (f.contasOnly) partes.push(ROTULO_CONTAS_INCLUIDAS);
  if (filtroPrecoJustoLigado(f)) partes.push("Preço justo");
  return partes.length ? partes.join(" · ") : "Qualquer preço · todos os imóveis";
}
