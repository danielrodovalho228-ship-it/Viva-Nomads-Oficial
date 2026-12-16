/*
  Central da equipe, fatia 2c (mockup central-equipe-sequencia-completa, tela 10 "Credenciamento"). Puro.
  A decisão (aprovar para teste, ativar, descredenciar) vai ao registo de acções pela função decidir_credenciamento (0399).
*/
export const TEXTO_CREDENCIAMENTO_DECISAO = "Aprovar liga o avaliador às vistorias da cidade dele. Recusar diz o motivo, como nas outras filas.";

/** O erro do banco na decisão, numa frase para a equipe. */
export function fraseDoErroDaDecisao(e: { code?: string | null; message?: string | null }): string {
  if (e.code === "P0002") return "Este credenciamento já mudou de situação. Atualize a página.";
  if (/motivo_chk/.test(e.message ?? "")) return "Escreva o motivo: o avaliador precisa de saber porquê.";
  if (/tem de ser admin/.test(e.message ?? "")) return "Só a equipe da Viva decide o credenciamento.";
  return "Não foi possível registar a decisão agora. Tente de novo.";
}
