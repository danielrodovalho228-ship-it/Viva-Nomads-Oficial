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
 * Com a trava ligada (travaDoNaoFuiEuLigada), a trava do dinheiro (depois de um "Não fui eu") fica ativa até um laudo de identidade CONFIRMADO feito depois dela.
 * A conferência antiga da equipe não destrava: já existia antes da trava.
 */
export function travaAtiva(trava: { desde: string } | null, laudo: { criadoEm: string; confirmada: boolean } | null): boolean {
  if (!trava) return false;
  if (!laudo || !laudo.confirmada) return true;
  return !(Date.parse(laudo.criadoEm) > Date.parse(trava.desde));
}

/**
 * Decisão do Daniel (13/12/2026, "Seguir recomendado", opção a): enquanto a verificação de identidade não estiver ativa,
 * o "Não fui eu" NÃO tranca o dinheiro — sem verificação não há caminho para destrancar. Quando a verificação entrar
 * (com o CNPJ da LTDA), esta constante passa a true e vale o fluxo completo: trancar e destrancar pela verificação.
 */
export const VERIFICACAO_IDENTIDADE_ATIVA = false;

/** A trava do dinheiro no "Não fui eu" só liga com a verificação de identidade ativa. */
export function travaDoNaoFuiEuLigada(verificacaoAtiva: boolean): boolean {
  return verificacaoAtiva === true;
}

/** O que a rotina da trava confirmou: "desligada" (decisão de hoje), "travado" ou "falhou". */
export type ResultadoTrava = "travado" | "desligada" | "falhou";

export const TEXTOS_ALERTA = {
  titulo: "Entrada nova na sua conta",
  explicacao: "Sua conta foi aberta num aparelho que ela nunca tinha usado. Foi você?",
  fuiEu: "Fui eu",
  naoFuiEu: "Não fui eu",
  depoisFuiEu: "Obrigado por confirmar.",
} as const;

/** As frases do aviso depois do "Não fui eu"; cada uma só entra quando a rotina confirmou o que ela diz. */
export const FRASES_NAO_FUI_EU = {
  essaSessao: "Fechamos essa sessão.",
  outrasFechadas: "Fechamos as outras sessões.",
  outrasFalhou: 'Não foi possível fechar as outras sessões agora: use "Fechar as outras sessões", mais abaixo, para tentar de novo.',
  travaFeita: "As mudanças de dinheiro da conta ficam paradas por segurança.",
  travaFalhou: "Não foi possível parar as mudanças de dinheiro agora. Fale com a Viva.",
  fim: "Troque a senha agora e confira a sua chave Pix e os seus dados fiscais.",
} as const;

/** O aviso depois do "Não fui eu", feito só do que a rotina confirmou (o signOut das outras e a trava). */
export function avisoDepoisDoNaoFuiEu(r: { outrasFechadas: boolean; trava: ResultadoTrava | null }): string {
  const partes: string[] = [r.outrasFechadas ? FRASES_NAO_FUI_EU.outrasFechadas : FRASES_NAO_FUI_EU.outrasFalhou];
  if (r.trava === "travado") partes.push(FRASES_NAO_FUI_EU.travaFeita);
  if (r.trava === "falhou") partes.push(FRASES_NAO_FUI_EU.travaFalhou);
  partes.push(FRASES_NAO_FUI_EU.fim);
  return partes.join(" ");
}

/** Depois do "Não fui eu", o painel "dinheiro parado" só aparece com a trava confirmada (nunca com ela desligada). */
export function travadoDepoisDoNaoFuiEu(trava: ResultadoTrava | null): boolean {
  return trava === "travado";
}

/** A lista depois do "Não fui eu": só esvazia as outras sessões se o signOut delas confirmou; senão, sai só a fechada. */
export function listaDepoisDoNaoFuiEu<T extends { id: string; atual: boolean }>(lista: readonly T[], id: string, outrasFechadas: boolean): T[] {
  return lista.filter((x) => (outrasFechadas ? x.atual : x.id !== id));
}

/** Fecha as outras sessões (este aparelho fica). Só um signOut sem erro conta como fechado. */
export async function fecharAsOutras(signOut: (o: { scope: "others" }) => Promise<{ error: unknown }>): Promise<boolean> {
  try {
    const { error } = await signOut({ scope: "others" });
    return !error;
  } catch {
    return false;
  }
}

/** Só aparece com a trava ligada (fluxo de quando a verificação entrar). Não promete prazo nem caminho que não exista. */
export const MSG_DINHEIRO_PARADO =
  "As mudanças de dinheiro desta conta estão paradas por segurança. Fale com a Viva se precisar de ajuda.";

/** O e-mail do aparelho novo: só diz o que aconteceu e onde responder; nunca traz link para entrar nem pede código. */
export function emailAparelhoNovo(aparelho: string, quando: string): { assunto: string; texto: string } {
  return {
    assunto: "Entrada nova na sua conta da Viva Nomads",
    texto: [
      `Sua conta da Viva Nomads foi aberta num aparelho novo: ${aparelho}, em ${quando} (horário de Brasília).`,
      "",
      "Se foi você, não precisa fazer nada.",
      "Se não foi você, abra o site da Viva Nomads, vá em Conta › Segurança e toque em \"Não fui eu\": fechamos as outras sessões. Depois, troque a senha e confira a sua chave Pix e os seus dados fiscais.",
    ].join("\n"),
  };
}
