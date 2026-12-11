/*
  Vistoria guiada — o lado do SITE da ponte "abrir-vistoria" (PURO). O aplicativo (Viva-Nomads-App, src/vistoria/pedido.ts)
  abre os fluxos da vistoria quando a página do site lhe manda, pela casca:
    { tipo: "abrir-vistoria", fluxo: "entrada" | "saida", conta: "<id>" }
  e só no build piloto com a conta na lista do piloto (src/vistoria/chave.ts).
  A chave do site é a MESMA: a variável VISTORIA_CONTAS_PILOTO (ids separados por vírgula ou espaço), lida só no servidor
  (ponte-app-servidor.ts), com a mesma regra do app — um pedaço torto deita a lista toda fora. Sem ela, nada aparece.
*/

export const FLUXOS_DA_VISTORIA = ["entrada", "saida"] as const;
export type FluxoDaVistoria = (typeof FLUXOS_DA_VISTORIA)[number];

/** O id de uma conta, como o app o aceita: letras, números, hífen e sublinhado, até 64. */
const CONTA = /^[A-Za-z0-9_-]{1,64}$/;

/** A lista de contas do piloto; um pedaço torto deita a lista toda fora (a mesma regra de contasDaLista no app). */
export function contasDoPiloto(texto: string | undefined): string[] {
  if (typeof texto !== "string") return [];
  const partes = texto.split(/[\s,]+/).filter(Boolean);
  return partes.every((p) => CONTA.test(p)) ? [...new Set(partes)] : [];
}

/** A conta da sessão, se a chave do piloto a deixa pedir a vistoria ao app; senão null (e nada se desenha). */
export function contaDoPilotoDaVistoria(lista: string | undefined, userId: string | null | undefined): string | null {
  // A lista só guarda ids limpos: um id torto nunca está nela, e nunca vai torto na mensagem.
  return userId && contasDoPiloto(lista).includes(userId) ? userId : null;
}

/** A mensagem exata que o app aceita (pedidoDeVistoria). */
export function mensagemAbrirVistoria(fluxo: FluxoDaVistoria, conta: string): string {
  return JSON.stringify({ tipo: "abrir-vistoria", fluxo, conta });
}
