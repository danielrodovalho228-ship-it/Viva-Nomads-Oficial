/*
  Auditoria anti-"cara de IA" (04/12, item 3): a barra de progresso cresce por transform (scaleX a partir da esquerda),
  não pela largura — animar a largura refaz o layout a cada quadro. PURO. A barra ocupa a calha toda (w-full
  origin-left) e a escala diz quanto está cheio; o valor sai sempre entre 0 e 1.
*/
export function escalaDaBarra(pct: number): { transform: string } {
  const p = Number.isFinite(pct) ? Math.min(100, Math.max(0, pct)) : 0;
  return { transform: `scaleX(${p / 100})` };
}
