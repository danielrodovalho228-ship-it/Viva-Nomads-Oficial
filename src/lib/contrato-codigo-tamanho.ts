/*
  E1287 (N1) — o tamanho do código de ASSINATURA (contrato e aditivo), num módulo puro sem node:crypto, para a tela do
  cliente ler a mesma constante que gerarCodigoAssinatura (src/lib/contrato-codigo.ts, que a reexporta).
  Não é o código de acesso do Auth (TAMANHO_CODIGO, em src/lib/seguranca/codigo-acesso.ts).
*/
export const TAMANHO_CODIGO_ASSINATURA = 6;
