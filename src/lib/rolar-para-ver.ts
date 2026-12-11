/*
  E1391 (D3) — leva a vista a um elemento que acabou de aparecer no lugar de um conteúdo longo (a confirmação do pedido
  publicado no lugar do formulário): o topo do elemento fica logo abaixo do cabeçalho preso (o <header> pegajoso do
  site ou o scroll-padding-top do app), sem animação. Só no navegador.
*/
export function rolarParaVer(el: HTMLElement): void {
  // E1391 lote 2 (D4): na casca do painel (≥ lg) quem rola é o <main>, não a janela — rola-se o contêiner do elemento.
  for (let pai = el.parentElement; pai && pai !== document.documentElement; pai = pai.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(pai).overflowY) && pai.scrollHeight > pai.clientHeight) {
      const topo = pai.scrollTop + el.getBoundingClientRect().top - pai.getBoundingClientRect().top - 8;
      pai.scrollTo({ top: Math.max(0, topo + 150), behavior: "instant" });
      return;
    }
  }
  const presos = [...document.querySelectorAll("header")].filter((h) => /sticky|fixed/.test(getComputedStyle(h).position));
  const cabecalho = Math.max(0, ...presos.map((h) => h.getBoundingClientRect().bottom));
  const folga = Math.max(cabecalho, parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + 8;
  window.scrollTo({ top: Math.max(0, window.scrollY + el.getBoundingClientRect().top - folga), behavior: "instant" });
}
