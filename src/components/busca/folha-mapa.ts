/**
 * F5 (mockup busca-mapa-mobile, 06/12): no celular, com o mapa aberto, a folha de cartões por baixo do mapa começa
 * pelo imóvel do pin tocado; os outros seguem na ordem da busca.
 */
export function cartoesDaFolha<T extends { id: string }>(lista: readonly T[], selecionadoId: string | null): T[] {
  const sel = selecionadoId ? lista.find((p) => p.id === selecionadoId) : undefined;
  return sel ? [sel, ...lista.filter((p) => p !== sel)] : [...lista];
}

/**
 * F5: ao abrir a vista do mapa no celular, quanto a página rola (px) para o mapa ficar logo abaixo da faixa fixa dos
 * filtros — o mapa em cima, o primeiro cartão inteiro por baixo e o segundo a espreitar, como no mockup.
 */
export function rolagemAteOMapa(topoDoMapa: number, fimDaFaixaFixa: number, folga = 12): number {
  return Math.round(topoDoMapa - fimDaFaixaFixa - folga);
}
