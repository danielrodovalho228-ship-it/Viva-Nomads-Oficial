/*
  I4 — /pedidos/novo em pré-lançamento: o pedido não cria expectativa de resposta rápida enquanto há poucos proprietários.
  Puro (node --test). PROPOSTA DE TEXTO (vai ao coordenador no lote antes do merge).
*/
export const AVISO_PEDIDO_PRE_LANCAMENTO =
  "Estamos em pré-lançamento: ainda há poucos proprietários na plataforma. Seu pedido fica publicado e é respondido por quem anunciar na sua cidade (as respostas podem demorar só em feriados).";

/** O aviso do pedido: com a chave de pré-lançamento ligada, o texto; desligada, nada. */
export function avisoPedidoPreLancamento(preLancamento: boolean): string | null {
  return preLancamento ? AVISO_PEDIDO_PRE_LANCAMENTO : null;
}
