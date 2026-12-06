/*
  E1298 — a ocupação na busca (PURO): a janela que a data de entrada confere e o que a /buscar diz quando a leitura da
  ocupação falhou.
*/

/** O mínimo de estadia da Viva (dias): nenhuma estadia é mais curta. */
export const ESTADIA_MINIMA_VIVA = 30;

/**
 * Quantos dias a partir da entrada têm de estar livres: o maior entre o início da faixa escolhida (a faixa "1–2 meses",
 * 60, começa em 30) e o mínimo do próprio anúncio — e nunca menos que o mínimo da Viva.
 */
export function estadiaConferida(p: { minPeriodDays?: number | null }, periodo: number | undefined): number {
  return Math.max(ESTADIA_MINIMA_VIVA, periodo ? periodo - 30 : 0, Number(p.minPeriodDays) || 0);
}

/** Texto do coordenador (ORDEM-1723). */
export const AVISO_OCUPACAO_NAO_CONFERIDA = "Não conseguimos conferir as datas agora. Confira a disponibilidade no anúncio antes de se candidatar.";

/** A leitura da ocupação falhou nesta lista? (Anúncio de exemplo, sem leitura, não acende o aviso.) */
export function ocupacaoNaoConferida(lista: { ocupacaoConferida?: boolean }[]): boolean {
  return lista.some((p) => p.ocupacaoConferida === false);
}

/** Chave do alerta operacional: uma por hora (UTC), por mais falhas que haja nessa hora. */
export function chaveAlertaOcupacao(agora: Date): string {
  return `alerta_ocupacao:${agora.toISOString().slice(0, 13)}`;
}
