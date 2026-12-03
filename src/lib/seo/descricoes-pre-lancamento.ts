/*
  E1297 (c) — descrições de /buscar e /pedidos/novo honestas na fase de pré-lançamento. PURO.
  PROPOSTA DE TEXTO (os textos de pré-lançamento vão ao coordenador no lote antes do merge). Com a chave
  PRE_LANCAMENTO desligada (dia do lançamento), voltam os textos de sempre, guardados aqui como estavam.
*/
export const DESCRICAO_BUSCAR =
  "Encontre imóveis mobiliados para locação mensal de 30 a 180 dias. Filtre por cidade, preço, quartos e pelo selo Pronto para Morar.";
export const DESCRICAO_PEDIDO_NOVO =
  "Diga o que você precisa — cidade, data, prazo e orçamento — e receba respostas de proprietários com imóveis mobiliados compatíveis.";

const BUSCAR_PRE_LANCAMENTO =
  "Plataforma em pré-lançamento: a vitrine de imóveis mobiliados de 30 a 180 dias ainda mostra anúncios de exemplo, marcados em cada cartão. Filtre por cidade, preço, quartos e pelo selo Pronto para Morar.";
const PEDIDO_NOVO_PRE_LANCAMENTO =
  "Plataforma em pré-lançamento: diga o que você precisa — cidade, data, prazo e orçamento. O pedido fica publicado para os proprietários da cidade, mas as respostas podem demorar.";

export const descricaoBuscar = (preLancamento: boolean): string => (preLancamento ? BUSCAR_PRE_LANCAMENTO : DESCRICAO_BUSCAR);
export const descricaoPedidoNovo = (preLancamento: boolean): string => (preLancamento ? PEDIDO_NOVO_PRE_LANCAMENTO : DESCRICAO_PEDIDO_NOVO);
