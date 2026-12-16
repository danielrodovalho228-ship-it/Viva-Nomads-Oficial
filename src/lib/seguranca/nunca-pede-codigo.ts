/*
  Segurança F3c — "A Viva nunca pede o seu código" (/seguranca/codigo). FONTE ÚNICA dos textos da página e do rótulo
  dos caminhos até ela (Sua segurança, Conta › Segurança, Central de ajuda). Puro.
  Os três usos do código são os que existem hoje: entrar (/api/auth/codigo), as mudanças de dinheiro (F2a/F2b) e
  apagar a conta (E1349).
*/
import { TAMANHO_CODIGO } from "./codigo-acesso.ts";

export const HREF_NUNCA_PEDE_CODIGO = "/seguranca/codigo";
export const TITULO_NUNCA_PEDE_CODIGO = "A Viva nunca pede o seu código";
export const RESUMO_NUNCA_PEDE_CODIGO = `O código de ${TAMANHO_CODIGO} dígitos que chega no seu e-mail é só seu. Ninguém da Viva Nomads pede esse código: nem por chat, chamado, e-mail, WhatsApp ou telefone.`;

export const PARA_QUE_SERVE: readonly string[] = [
  "Entrar na sua conta.",
  "Confirmar mudanças de dinheiro: a chave Pix e os dados fiscais.",
  "Confirmar que você quer apagar a conta.",
];

export const NUNCA_PEDIMOS: readonly string[] = [
  "O código que chega no seu e-mail.",
  "A sua senha.",
  "Os códigos de recuperação da verificação em duas etapas.",
  "Pix ou depósito fora do contrato.",
];

export const SE_PEDIRAM: readonly string[] = [
  "Não passe o código. Quem pede o código quer entrar na sua conta.",
  'Se você já passou, entre e vá em Conta › Segurança. Toque em "Não fui eu" na sessão que você não reconhece, ou em "Fechar as outras sessões".',
  "Se você criou uma senha, troque a senha.",
  'Conte para a Viva: abra um chamado em "Segurança, golpe ou pagamento por fora".',
];
