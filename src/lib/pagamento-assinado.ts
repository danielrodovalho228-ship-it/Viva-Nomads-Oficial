/*
  E1284 (ORDENS-DUET 1585, 1604 e 1605) — o pagamento só depois das duas assinaturas. A regra e a frase numa fonte só:
  a ação (marcarPagamentoRecebido) recusa antes de inserir, a tela troca o botão de registar pela frase, e a política
  da base de dados (0379) é a parede.
*/

export const MSG_PAGAMENTO_SO_ASSINADO = "O pagamento só pode ser registrado depois de o contrato ser assinado pelas duas partes.";

/** O contrato está assinado pelas DUAS partes (o dono e o morador)? Sem a linha lida, não. */
export function assinadoPelasDuas(c: { assinado_proprietario_em?: string | null; assinado_inquilino_em?: string | null } | null | undefined): boolean {
  return !!c?.assinado_proprietario_em && !!c?.assinado_inquilino_em;
}
