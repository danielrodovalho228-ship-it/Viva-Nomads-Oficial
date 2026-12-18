/*
  A sinalização da página nova do anúncio (ordem do coordenador, 17/12), sem nenhuma importação: lida pelo next.config.ts
  (a reescrita de /imoveis/:id) e pela rota /anuncio-novo/[id]. Desligada por padrão; só o valor exato "on" liga.
*/
export const AMBIENTE_ANUNCIO_NOVO = "ANUNCIO_NOVO_ATIVO";

/** A página nova vale? Desligada por padrão; só o valor exato "on" liga. */
export function paginaNovaLigada(valor: string | undefined): boolean {
  return valor === "on";
}
