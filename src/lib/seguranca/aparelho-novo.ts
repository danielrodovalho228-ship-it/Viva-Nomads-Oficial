/*
  Segurança F2c — o alerta de aparelho novo e o caminho "Não fui eu" (puro; node --test). O aparelho é o mesmo rótulo
  da lista de sessões ("Chrome no Windows", aparelhoDoUserAgent). PROPOSTA DE TEXTO.
*/

export type DecisaoEntrada = "primeiro" | "conhecido" | "novo";

/** O primeiro aparelho da conta não alerta (não há com que comparar); um aparelho que a conta nunca usou alerta. */
export function decidirEntrada(conhecidos: readonly string[], aparelho: string): DecisaoEntrada {
  if (conhecidos.length === 0) return "primeiro";
  return conhecidos.includes(aparelho) ? "conhecido" : "novo";
}

/**
 * A trava do dinheiro (depois de um "Não fui eu") fica ativa até um laudo de identidade CONFIRMADO feito depois dela.
 * A conferência antiga da equipe não destrava: já existia antes da trava.
 */
export function travaAtiva(trava: { desde: string } | null, laudo: { criadoEm: string; confirmada: boolean } | null): boolean {
  if (!trava) return false;
  if (!laudo || !laudo.confirmada) return true;
  return !(Date.parse(laudo.criadoEm) > Date.parse(trava.desde));
}

export const TEXTOS_ALERTA = {
  titulo: "Entrada nova na sua conta",
  explicacao: "Sua conta foi aberta num aparelho que ela nunca tinha usado. Foi você?",
  fuiEu: "Fui eu",
  naoFuiEu: "Não fui eu",
  depoisFuiEu: "Obrigado por confirmar.",
  depoisNaoFuiEu:
    "Fechamos as outras sessões e paramos as mudanças de dinheiro da conta até a identidade ser confirmada outra vez. Troque a senha agora.",
} as const;

export const MSG_DINHEIRO_PARADO =
  "As mudanças de dinheiro estão paradas desde que você marcou \"Não fui eu\". Elas voltam quando a identidade for confirmada outra vez. Fale com a Viva se precisar de ajuda.";

/** O e-mail do aparelho novo: só diz o que aconteceu e onde responder; nunca traz link para entrar nem pede código. */
export function emailAparelhoNovo(aparelho: string, quando: string): { assunto: string; texto: string } {
  return {
    assunto: "Entrada nova na sua conta da Viva Nomads",
    texto: [
      `Sua conta da Viva Nomads foi aberta num aparelho novo: ${aparelho}, em ${quando} (horário de Brasília).`,
      "",
      "Se foi você, não precisa fazer nada.",
      "Se não foi você, abra o site da Viva Nomads, vá em Conta › Segurança e toque em \"Não fui eu\": fechamos as outras sessões e paramos as mudanças de dinheiro até a identidade ser confirmada outra vez.",
    ].join("\n"),
  };
}
