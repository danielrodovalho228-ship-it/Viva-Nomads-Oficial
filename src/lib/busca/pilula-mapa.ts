/**
 * E1373 (especificação aprovada do E1358): a pílula flutuante "Mapa | N imóveis" da /buscar no celular. A contagem é a
 * MESMA da lista (results.length) e a pílula só aparece com a lista à vista e pelo menos 1 imóvel — com o mapa aberto, o
 * lugar é do botão "Lista".
 */
export function textoPilulaMapa(n: number): string {
  return `${n} ${n === 1 ? "imóvel" : "imóveis"}`;
}

export function rotuloPilulaMapa(n: number): string {
  return n === 1 ? "Ver o imóvel no mapa" : `Ver os ${n} imóveis no mapa`;
}

export function mostraPilulaMapa({ n, mapaNoCelular }: { n: number; mapaNoCelular: boolean }): boolean {
  return n > 0 && !mapaNoCelular;
}
