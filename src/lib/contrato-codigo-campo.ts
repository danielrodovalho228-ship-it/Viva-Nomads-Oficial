/*
  E1287 (ORDEM-1698) — o campo do código do aditivo: o comprimento lê TAMANHO_CODIGO_ASSINATURA, a mesma constante de
  gerarCodigoAssinatura e da frase do aditivo. Puro (a tela do cliente importa-o).
*/
import { TAMANHO_CODIGO_ASSINATURA } from "./contrato-codigo-tamanho.ts";

/** O código digitado tem o comprimento do código de assinatura (o campo já só deixa entrar dígitos). */
export function codigoAssinaturaCompleto(codigo: string): boolean {
  return codigo.length === TAMANHO_CODIGO_ASSINATURA;
}
