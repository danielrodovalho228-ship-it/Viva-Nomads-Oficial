/*
  E1427 produção — "Editar anúncio" do menu (tela 6 do mapa). PURO (node --test). Decisão do Gerente de 21:40 CST
  (12/12/2026): a lista de escolha do mockup aparece sempre, mesmo com um só anúncio. Na junção com o #4687 (decisão do Gerente,
  opção B, 13/12/2026) ficou este módulo; o da Code 6 (lib/painel/escolher-casa) saiu, sem duplicação. As peças são as de Meus imóveis (lib/anuncio): o título do cartão, o passo que falta (E1425, no lugar da contagem do E1331) e as cópias de
  rascunho repetidas (E383), que não contam como casa.
*/
import { gruposRascunhosDuplicados } from "../anuncio/rascunhos-duplicados.ts";
import { mostrarPrecoNoCartao, nomeDoRascunho, tituloDoCartao } from "../anuncio/cartao-rascunho.ts";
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
  /** Rascunho: o passo que falta, em texto (oQueFaltaNoRascunho, E1425: decisão do Gerente de 13/12/2026); sem a leitura, null. */
  falta: string | null;
  /** Rascunho: onde parou (hrefContinuarRascunho; sem a leitura, hrefPassoDoRascunho). */
  continuar: string;
  /** O dia do cadastro (created_at, ISO); distingue os rascunhos sem título. Sem a leitura, null. */
  criado?: string | null;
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

// E1425 (decisão do Gerente de 13/12/2026): o conteúdo do mockup em português do Brasil, não o de Portugal.
export const TEXTO_ESCOLHER_CASA = "Escolha a casa que você quer editar.";
export const HREF_ANUNCIAR_OUTRA = "/dashboard/imoveis/novo";

/** As casas que contam: sem as cópias de um rascunho repetido (fica a primeira de cada grupo, como em Meus imóveis). */
function semCopias(casas: readonly CasaDoDono[]): CasaDoDono[] {
  const copias = new Set(gruposRascunhosDuplicados(casas as CasaDoDono[]).flatMap((g) => g.slice(1)));
  return casas.filter((c) => !copias.has(c.id));
}

const hrefDaCasa = (c: CasaDoDono): string => (c.status === "draft" ? c.continuar : `/dashboard/imoveis/${encodeURIComponent(c.id)}/editar`);

/** E1425 (decisões do Gerente de 14/12/2026): o rascunho pela regra única do nome (nomeDoRascunho, a mesma de Meus imóveis,
 *  do Início, de Anunciar e do e-mail); o anúncio no ar ou pausado, o título gravado. */
function rotuloDaCasa(c: CasaDoDono): string {
  return c.status === "draft" ? nomeDoRascunho(c.title, c.criado) : tituloDoCartao(c.title);
}

function apoioDaCasa(c: CasaDoDono): string {
  if (c.status === "draft") return c.falta === null ? "Rascunho" : `Rascunho · ${c.falta}`;
  const estado = c.status === "active" ? "Anúncio ativo" : "Anúncio pausado";
  return mostrarPrecoNoCartao(c.mensal) ? `${estado} · ${formatBRL(c.mensal!)}/mês` : estado;
}

/** As linhas da tela de escolha, na ordem de Meus imóveis. */
export function linhasDaEscolha(casas: readonly CasaDoDono[]): LinhaDaEscolha[] {
  return semCopias(casas).map((c) => ({
    id: c.id,
    rotulo: rotuloDaCasa(c),
    apoio: apoioDaCasa(c),
    valor: c.status === "draft" ? "Continuar" : "Editar",
    href: hrefDaCasa(c),
    foto: fotoDeVerdade(c.foto),
  }));
}
