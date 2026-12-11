/*
  E1402 (Pista 3, 11/12) — a conferência das abas do anúncio (E781) não luta com a rolagem de quem usa a página. PURO.
  Depois do toque na aba, a página confere de novo (de 350 em 350 ms) se a seção continua logo abaixo das abas — para o
  layout que muda ao carregar. A rolagem da aba é instantânea (window.scrollTo com behavior "instant", que passa por cima do
  html scroll-smooth): a página não desliza, fica logo no alvo, e a aba guarda `de` = `alvo` = esse ponto. Fora dele (com
  2 px de folga), a página saiu de lá por outra origem — a pessoa rolou: a conferência para.
*/
export interface Deixada {
  de: number;
  alvo: number;
}

export function aPessoaRolou(r: { deixada: Deixada | null; agora: number }): boolean {
  if (!r.deixada) return false;
  const min = Math.min(r.deixada.de, r.deixada.alvo) - 2;
  const max = Math.max(r.deixada.de, r.deixada.alvo) + 2;
  return r.agora < min || r.agora > max;
}

/** O alvo de uma rolagem até `delta` px a partir de `y`, dentro do que a página deixa rolar. */
export function alvoDaRolagem(y: number, delta: number, maximo: number): number {
  return Math.min(Math.max(0, y + delta), Math.max(0, maximo));
}
