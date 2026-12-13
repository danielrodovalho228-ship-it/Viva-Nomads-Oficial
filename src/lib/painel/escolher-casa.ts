/*
  E1425, destinos do menu (mockup menu-destinos-celular, tela 6): a escolha da casa em "Editar anúncio". PURO.
  Sem regra nova: o destino de cada casa é o de Meus imóveis (publicada → o editor; rascunho → onde parou, pela 1.ª etapa
  com pendência), o estado é o verdadeiro (properties.status), o número é o total por mês que o cartão do dono destaca,
  e os rascunhos repetidos mostram só o mais recente (E383). Textos: PROPOSTA DE TEXTO a partir do mockup (pt-BR).
*/
import { hrefContinuarRascunho, mostrarPrecoNoCartao, textoFaltamItens, tituloDoCartao } from "../anuncio/cartao-rascunho.ts";
import { hrefPassoDoRascunho } from "../anuncio/destino-pendencia.ts";
import { gruposRascunhosDuplicados } from "../anuncio/rascunhos-duplicados.ts";
import { formatBRL } from "../utils.ts";

export const HREF_ANUNCIAR_OUTRA = "/dashboard/imoveis/novo";

export interface CasaDaEscolha {
  id: string;
  title: string | null;
  status: "active" | "paused" | "draft";
  /** O total por mês (com contas) do cartão de Meus imóveis — precoDoImovel(p).totalPorMes. */
  totalPorMes: number | null;
  city?: string | null;
  neighborhood?: string | null;
  bedrooms?: number | null;
  /** A 1.ª foto do anúncio (mockup 12/12: o cartão da casa com a foto). Só URL de verdade; o resto não vira moldura. */
  foto?: string | null;
}

/** O que falta no rascunho, da MESMA conta de Meus imóveis (pendenciasParaPublicar). Sem leitura, não entra no mapa. */
export interface PendenciaDaEscolha {
  total: number;
  primeiraEtapa: number | null;
}

export interface LinhaDaEscolha {
  id: string;
  nome: string;
  estado: string;
  acao: "Editar" | "Continuar";
  href: string;
  foto: string | null;
}

/** A mesma regra de Meus imóveis (hasPhoto): http(s) ou caminho do site. Sem foto, nada (t622: nenhuma moldura vazia). */
const fotoDe = (s?: string | null) => (typeof s === "string" && (/^https?:\/\//.test(s) || s.startsWith("/")) ? s : null);

const ROTULO_PUBLICADA = { active: "Anúncio ativo", paused: "Anúncio pausado" } as const;

export function linhasDaEscolha(casas: readonly CasaDaEscolha[], pendencias: Readonly<Record<string, PendenciaDaEscolha>>): LinhaDaEscolha[] {
  const copias = new Set(gruposRascunhosDuplicados([...casas]).flatMap((g) => g.slice(1)));
  const visiveis = casas.filter((c) => !copias.has(c.id));
  const publicadas = visiveis.filter((c) => c.status !== "draft");
  const rascunhos = visiveis.filter((c) => c.status === "draft");
  return [
    ...publicadas.map((c): LinhaDaEscolha => {
      const preco = typeof c.totalPorMes === "number" && mostrarPrecoNoCartao(c.totalPorMes) ? ` · ${formatBRL(c.totalPorMes)}/mês` : "";
      return { id: c.id, nome: tituloDoCartao(c.title), estado: `${ROTULO_PUBLICADA[c.status as "active" | "paused"]}${preco}`, acao: "Editar", href: `/dashboard/imoveis/${c.id}/editar`, foto: fotoDe(c.foto) };
    }),
    ...rascunhos.map((c): LinhaDaEscolha => {
      const pend = pendencias[c.id];
      return {
        id: c.id,
        nome: tituloDoCartao(c.title),
        estado: pend ? `Rascunho · ${textoFaltamItens(pend.total)}` : "Rascunho",
        acao: "Continuar",
        href: pend ? hrefContinuarRascunho(pend, c.id) : hrefPassoDoRascunho(c.id),
        foto: fotoDe(c.foto),
      };
    }),
  ];
}
