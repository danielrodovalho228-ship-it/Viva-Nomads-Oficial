/*
  E1360 (ORDEM-DUET-2172) — "Usar dados do meu imóvel" no Simulador: a decisão do clique, sem tela.
  Antes o clique lia `properties[0]` (o anúncio mais novo de qualquer status). Um rascunho mais novo tem valor mensal 0 e
  nada vinha, em silêncio; a falha da leitura também era engolida. Aqui: cada clique tem um de quatro resultados, todos
  visíveis — preencher (1 anúncio com valor mensal), escolher (vários), nenhum, falha (com a linha de diagnóstico).
*/
import type { EntradaImovel } from "./calculo-imovel.ts";

/** PROPOSTA DE TEXTO */
export const TEXTO_SEM_ANUNCIO = "Você ainda não tem um anúncio com valor mensal. Preencha os números abaixo.";
/** PROPOSTA DE TEXTO */
export const TEXTO_FALHA_LEITURA = "Não conseguimos ler o seu anúncio agora. Tente de novo ou preencha os números abaixo.";
/** A marca de cada campo que veio do anúncio. */
export const MARCA_DO_ANUNCIO = "do seu anúncio";

/** Os campos do simulador que um anúncio tem. */
export type CampoDoAnuncio = "valorMensal" | "condoIptu" | "contas";
export type ValoresDoAnuncio = Partial<Record<CampoDoAnuncio, number>>;

/** O que a rota /api/properties/mine devolve de cada imóvel e o clique usa. */
export interface ImovelLido {
  id: string;
  title: string;
  status?: string;
  monthlyPrice: number;
  condoFee?: number;
  utilitiesEstimate?: number;
}

export interface AnuncioParaSimular {
  id: string;
  titulo: string;
  valores: ValoresDoAnuncio;
}

export type Leitura = { ok: true; properties: ImovelLido[] } | { ok: false; diagnostico: string };

export type ResultadoDoClique =
  | { tipo: "preencher"; anuncio: AnuncioParaSimular }
  | { tipo: "escolher"; anuncios: AnuncioParaSimular[] }
  | { tipo: "nenhum"; texto: string }
  | { tipo: "falha"; texto: string; diagnostico: string };

const positivo = (v: unknown): number | undefined => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

/** Só os anúncios com valor mensal, na ordem da rota; cada um com os campos que tem. */
export function anunciosParaSimular(properties: ImovelLido[]): AnuncioParaSimular[] {
  const lista: AnuncioParaSimular[] = [];
  for (const p of properties) {
    const valorMensal = positivo(p.monthlyPrice);
    if (!valorMensal) continue;
    const valores: ValoresDoAnuncio = { valorMensal };
    const condo = positivo(p.condoFee);
    if (condo) valores.condoIptu = condo;
    const contas = positivo(p.utilitiesEstimate);
    if (contas) valores.contas = contas;
    lista.push({ id: p.id, titulo: p.title?.trim() || "Anúncio sem título", valores });
  }
  return lista;
}

/**
 * Nuance do coordenador (VISITA 2, 09/12): conta apagada (E1349, profiles.apagada_em) fica fora — nenhum anúncio dela vai
 * para o simulador, nem os pausados que o E1349 deixa por terem contrato. Os anúncios apagados já não existem na tabela.
 */
export function anunciosDaConta<T>(properties: T[], apagadaEm: string | null): T[] {
  return apagadaEm ? [] : properties;
}

export function resultadoDoClique(leitura: Leitura): ResultadoDoClique {
  if (!leitura.ok) return { tipo: "falha", texto: TEXTO_FALHA_LEITURA, diagnostico: leitura.diagnostico };
  const anuncios = anunciosParaSimular(leitura.properties);
  if (anuncios.length === 0) return { tipo: "nenhum", texto: TEXTO_SEM_ANUNCIO };
  if (anuncios.length === 1) return { tipo: "preencher", anuncio: anuncios[0] };
  return { tipo: "escolher", anuncios };
}

/** Põe na entrada só os campos que o anúncio tem; devolve também o que foi marcado "do seu anúncio". */
export function preencherComAnuncio(e: EntradaImovel, anuncio: AnuncioParaSimular): { entrada: EntradaImovel; marcados: ValoresDoAnuncio } {
  const marcados: ValoresDoAnuncio = { ...anuncio.valores };
  return { entrada: { ...e, ...marcados }, marcados };
}

/** O campo segue "do seu anúncio" enquanto o número for o do anúncio; editado, a marca sai. */
export function campoDoAnuncio(e: EntradaImovel, marcados: ValoresDoAnuncio, campo: CampoDoAnuncio): boolean {
  return marcados[campo] !== undefined && e[campo] === marcados[campo];
}

type Buscar = (url: string) => Promise<Response>;

/** Lê os anúncios do dono no clique. `exigir=1`: a falha do banco chega como 500, não como lista vazia. */
export async function lerMeusAnuncios(buscar: Buscar = (u) => fetch(u, { cache: "no-store" })): Promise<Leitura> {
  let r: Response;
  try {
    r = await buscar("/api/properties/mine?exigir=1");
  } catch (err) {
    return { ok: false, diagnostico: `Sem resposta do servidor: ${err instanceof Error ? err.message : String(err)}` };
  }
  let corpo: unknown = null;
  try {
    corpo = await r.json();
  } catch {
    corpo = null;
  }
  const erro = (corpo as { erro?: unknown } | null)?.erro;
  if (!r.ok) return { ok: false, diagnostico: `HTTP ${r.status}${typeof erro === "string" && erro ? ` — ${erro}` : ""}` };
  const properties = (corpo as { properties?: unknown } | null)?.properties;
  if (!Array.isArray(properties)) return { ok: false, diagnostico: `HTTP ${r.status} — a resposta veio sem a lista de anúncios` };
  return { ok: true, properties: properties as ImovelLido[] };
}
