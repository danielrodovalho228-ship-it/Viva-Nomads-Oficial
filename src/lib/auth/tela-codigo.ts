/*
  E1309 — textos e decisões PURAS da tela do código de acesso (especificação do coordenador,
  resposta-coordenador-03-12-e1309-tela-codigo.md). Regra central: a tela nunca envia um código por iniciativa
  própria; quem decide se um código vale é o servidor. O relógio da aba só escolhe a frase de uma recusa.
*/
import { MSG_CODIGO_INCORRETO, TEXTO_VALIDADE_CODIGO, codigoVencido, mensagemVerificarCodigo } from "../seguranca/codigo-acesso.ts";

/** Sob o campo do código: diz desde o início que só vale o último. */
export const MSG_SO_VALE_O_ULTIMO = `Só vale o último código que enviamos. Ele vale por ${TEXTO_VALIDADE_CODIGO}.`;
/** Recusa do servidor quando a aba sabe que o código dela venceu ou foi trocado. */
export const MSG_CODIGO_VENCEU_OU_TROCADO =
  "Este código venceu ou foi trocado por um mais novo. Use o último código que chegou no seu e-mail ou peça outro.";
/** Depois de tocar em "Reenviar". */
export const MSG_NOVO_CODIGO_ENVIADO = "Enviamos um novo código. Use só o mais recente.";
/** Outra aba deste navegador pediu um código mais novo para o mesmo e-mail. */
export const MSG_CODIGO_MAIS_NOVO_NOUTRA_ABA = "Um código mais novo foi pedido. Use o último que chegou no seu e-mail.";

/** O "Reenviar" à espera. */
export function textoEsperaReenvio(segundos: number): string {
  return `Você pode pedir outro código em ${segundos} s.`;
}

/**
 * A frase de uma recusa do "Entrar". O Supabase responde igual (otp_expired, "Token has expired or is invalid") a um
 * código errado, vencido ou trocado, por isso a resposta sozinha não separa os casos. A frase do coordenador para
 * vencido/trocado aparece quando a aba tem um sinal: outra aba pediu um código mais novo, ou o último envio desta aba
 * já passou da validade. Sem sinal, fica a frase de hoje. Em nenhum caso a recusa pede código.
 */
export function mensagemDaRecusa(
  erro: string,
  ctx: { enviadoEm: number | null; agora: number; maisNovoNoutraAba: boolean },
): string {
  const hoje = mensagemVerificarCodigo(erro);
  if (hoje !== MSG_CODIGO_INCORRETO) return hoje;
  const sinal = ctx.maisNovoNoutraAba || (ctx.enviadoEm != null && codigoVencido(ctx.enviadoEm, ctx.agora));
  return sinal ? MSG_CODIGO_VENCEU_OU_TROCADO : hoje;
}
