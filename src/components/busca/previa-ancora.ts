/**
 * E1382 — âncora do rato do cartão do mapa. O cartão aberto pelo hover guarda o ponto (clientX/Y) do rato que o
 * abriu. O autoPan do cartão desloca o mapa e o pin sai de baixo do rato parado; o Chrome então dispara
 * mouseout/mouseover verdadeiros com as MESMAS coordenadas. Um evento nesse ponto é o mapa a mexer-se, não a
 * pessoa: `parado(e)` diz que deve ser ignorado. O rato mexido de facto traz outro ponto e segue o caminho normal.
 */
export type PontoDoRato = { clientX: number; clientY: number };

export function criarAncoraDoRato() {
  let ponto: PontoDoRato | null = null;
  return {
    abrir(e?: PontoDoRato) {
      ponto = e ? { clientX: e.clientX, clientY: e.clientY } : null;
    },
    soltar() {
      ponto = null;
    },
    parado(e?: PontoDoRato): boolean {
      return ponto !== null && e !== undefined && e.clientX === ponto.clientX && e.clientY === ponto.clientY;
    },
  };
}
