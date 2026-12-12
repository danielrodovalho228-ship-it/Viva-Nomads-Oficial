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

type Faixa = { top: number; bottom: number };

/**
 * E1405 (achado do Daniel no uso real): a pílula flutuante não pode ficar por cima do primeiro cartão da lista. Na carga, a
 * 390 × 844 em produção, ela tapava 48 px do cartão (a linha do preço). Tapa quando as faixas verticais se cruzam (encostar
 * borda com borda não conta); sem cartão não há o que tapar.
 */
export function pilulaTapaCartao(cartao: Faixa | null, pilula: Faixa): boolean {
  if (!cartao) return false;
  return cartao.top < pilula.bottom && cartao.bottom > pilula.top;
}

/**
 * E1405: a faixa de filtros (E780, sticky) está PRESA quando a página já rolou e o topo dela encostou no topo de prender
 * (0 no celular, 72 px no tablet). No computador ela segue no fluxo (lg:static → top "auto" → NaN): nunca presa.
 */
export function faixaEstaPresa({ rolagem, topo, topoPreso }: { rolagem: number; topo: number; topoPreso: number }): boolean {
  if (rolagem <= 0) return false;
  // Com topoPreso NaN (computador) a comparação dá sempre falso.
  return topo <= topoPreso + 0.5;
}
