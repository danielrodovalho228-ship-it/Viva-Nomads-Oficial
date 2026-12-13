/*
  E1427 produção — "Editar anúncio" do menu (tela 6 do mapa). PURO (node --test). Resposta do Gerente às dúvidas 7–11
  (12/12/2026): com um anúncio só, direto à edição dele; com mais de um, a tela de escolha do mockup; sem anúncios, Meus
  imóveis. As peças são as de Meus imóveis (lib/anuncio): o título do cartão, a contagem do que falta (E1331) e as cópias de
  rascunho repetidas (E383), que não contam como casa.
*/
import { gruposRascunhosDuplicados } from "../anuncio/rascunhos-duplicados.ts";
import { mostrarPrecoNoCartao, textoFaltamItens, tituloDoCartao } from "../anuncio/cartao-rascunho.ts";
import { formatBRL } from "../utils.ts";

export interface CasaDoDono {
  id: string;
  title: string | null;
  status: "draft" | "active" | "paused";
  city?: string | null;
  neighborhood?: string | null;
  bedrooms?: number | null;
  /** O valor mensal do cartão (precoDoImovel(p).mensal). */
  mensal: number | null;
  /** A primeira foto do anúncio (photos[0]), como gravada. */
  foto: string | null;
  /** Rascunho: quantos itens faltam (pendenciasParaPublicar); sem a leitura, null. */
  faltam: number | null;
  /** Rascunho: onde parou (hrefContinuarRascunho; sem a leitura, hrefPassoDoRascunho). */
  continuar: string;
}

export interface LinhaDaEscolha {
  id: string;
  rotulo: string;
  apoio: string;
  valor: "Editar" | "Continuar";
  href: string;
  /** A foto do cartão; null quando não há foto de verdade (sem moldura, t622). */
  foto: string | null;
}

/** A mesma regra do cartão de Meus imóveis: só um endereço (http(s) ou do site) é foto; o "nome" de uma foto não. */
const fotoDeVerdade = (s: string | null): string | null => (typeof s === "string" && (/^https?:\/\//.test(s) || s.startsWith("/")) ? s : null);

export const TEXTO_ESCOLHER_CASA = "Escolhe a casa que queres editar.";
export const HREF_ANUNCIAR_OUTRA = "/dashboard/imoveis/novo";
const HREF_MEUS_IMOVEIS = "/dashboard/imoveis";

/** As casas que contam: sem as cópias de um rascunho repetido (fica a primeira de cada grupo, como em Meus imóveis). */
function semCopias(casas: readonly CasaDoDono[]): CasaDoDono[] {
  const copias = new Set(gruposRascunhosDuplicados(casas as CasaDoDono[]).flatMap((g) => g.slice(1)));
  return casas.filter((c) => !copias.has(c.id));
}

const hrefDaCasa = (c: CasaDoDono): string => (c.status === "draft" ? c.continuar : `/dashboard/imoveis/${encodeURIComponent(c.id)}/editar`);

/** Para onde o "Editar anúncio" leva já: nenhuma casa → Meus imóveis; uma → a edição dela; várias → null (a escolha). */
export function destinoDoEditar(casas: readonly CasaDoDono[]): string | null {
  const contam = semCopias(casas);
  if (contam.length === 0) return HREF_MEUS_IMOVEIS;
  if (contam.length === 1) return hrefDaCasa(contam[0]);
  return null;
}

function apoioDaCasa(c: CasaDoDono): string {
  if (c.status === "draft") return c.faltam === null ? "Rascunho" : `Rascunho · ${textoFaltamItens(c.faltam)}`;
  const estado = c.status === "active" ? "Anúncio ativo" : "Anúncio pausado";
  return mostrarPrecoNoCartao(c.mensal) ? `${estado} · ${formatBRL(c.mensal!)}/mês` : estado;
}

/** As linhas da tela de escolha, na ordem de Meus imóveis. */
export function linhasDaEscolha(casas: readonly CasaDoDono[]): LinhaDaEscolha[] {
  return semCopias(casas).map((c) => ({
    id: c.id,
    rotulo: tituloDoCartao(c.title),
    apoio: apoioDaCasa(c),
    valor: c.status === "draft" ? "Continuar" : "Editar",
    href: hrefDaCasa(c),
    foto: fotoDeVerdade(c.foto),
  }));
}
