/*
  E1415 / M10 (ORDEM-DUET-2376) — a REGRA DA DURAÇÃO, uma só: "quanto tempo quero ficar" (X dias) cabe no anúncio quando o
  mínimo dele é ≤ X e o máximo é ≥ X. Sem mínimo, 30 dias; sem máximo, 180 — os mesmos padrões do banco.
  É a regra r5 de compatibilidade_pedidos (0388: dias between coalesce(min_period_days, 30) and
  coalesce(max_period_days, 180)); a prova executada da 0388 corre a mesma tabela de casos nas duas.
  Quem usa: o emparelhamento dos pedidos (banco e contador da tela) e o filtro "Quanto tempo você quer ficar?" da busca.
  PURO. Roda: node --test src/lib/pedidos/e1415-aviso-pedido.test.ts
*/
export const MIN_DIAS_PADRAO = 30;
export const MAX_DIAS_PADRAO = 180;

export function cabeNoPrazo(im: { minDias?: number | null; maxDias?: number | null }, dias: number): boolean {
  const min = im.minDias ?? MIN_DIAS_PADRAO;
  const max = im.maxDias ?? MAX_DIAS_PADRAO;
  return dias >= min && dias <= max;
}
