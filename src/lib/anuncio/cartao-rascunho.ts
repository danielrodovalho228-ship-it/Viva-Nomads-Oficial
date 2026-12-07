/*
  E1331 (PR 2): o cartão do anúncio em Meus imóveis — os textos e as regras do rascunho. PURO.
  Textos novos: PROPOSTA DE TEXTO (Canal, resposta-coordenador-04-12-e1331-cartao).
*/
import { destinoPendencia, hrefPassoDoRascunho } from "./destino-pendencia.ts";
import { ETAPA } from "./etapas-ids.ts";
import type { PendenciasParaPublicar } from "./pendencias-para-publicar.ts";

/** PROPOSTA DE TEXTO. */
export const TITULO_RASCUNHO_SEM_TITULO = "Rascunho sem título";
/** PROPOSTA DE TEXTO — a linha do cartão sem foto (t622: sem área de foto vazia; a linha mora no corpo do cartão). */
export const SEM_FOTOS_AINDA = "Sem fotos ainda";
/** PROPOSTA DE TEXTO — o convite ao lado de "Sem fotos ainda". */
export const CONVITE_ADICIONAR_FOTOS = "Adicionar fotos";

/** t622: para onde leva "Adicionar fotos" — o mesmo destino de uma pendência de fotos (rascunho → passo Fotos; fora do cadastro → seção Fotos do editor). */
export function hrefFotosDoCartao(imovel: { id: string; status: string | null | undefined }): string {
  return destinoPendencia(imovel, ETAPA.fotos);
}

export function tituloDoCartao(titulo: string | null | undefined): string {
  return (titulo ?? "").trim() || TITULO_RASCUNHO_SEM_TITULO;
}

/** PROPOSTA DE TEXTO — a contagem do cartão (nunca os nomes dos itens). */
export function textoFaltamItens(n: number): string {
  if (n <= 0) return "Pronto para publicar";
  return n === 1 ? "Falta 1 item para publicar" : `Faltam ${n} itens para publicar`;
}

/** Sem preço, sem bloco de preço: "R$ 0" nunca aparece como dado. */
export function mostrarPrecoNoCartao(mensal: number | null | undefined): boolean {
  return typeof mensal === "number" && Number.isFinite(mensal) && mensal > 0;
}

/** "Continuar editando": a primeira etapa com pendência (a etapa vai na URL como posição 0..9); nada falta → a revisão. */
export function hrefContinuarRascunho(pend: Pick<PendenciasParaPublicar, "primeiraEtapa">, id: string): string {
  return hrefPassoDoRascunho(id, (pend.primeiraEtapa ?? 10) - 1);
}
