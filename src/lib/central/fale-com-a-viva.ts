/**
 * Central da equipe, fatia 2a — Fale com a Viva (mockup central-equipe-sequencia-completa, tela 4, aprovado pelo Daniel
 * em 12/12/2026). As frases da tela; marcar a conversa como resolvida passa pela função resolver_atendimento (0400), que
 * escreve "atendimento_resolvido" no registo de acções na mesma transação.
 */
export const TEXTO_FALE_CONTEXTO = "O atendimento. A conversa é a mesma que a pessoa vê no lado dela.";
export const TEXTO_FALE_NOTA =
  "As conversas de atendimento são a única caixa que a equipe lê aqui. As conversas entre moradores e proprietários são deles, protegidas.";
export const ROTULO_RESOLVER_CONVERSA = "Marcar como resolvida";

/** O rótulo do atendimento no registo — o mesmo que a 0400 escreve. */
export function rotuloDoAtendimento(numero: string, assunto: string | null | undefined): string {
  return `Chamado ${numero} · ${(assunto ?? "").trim() || "sem assunto"}`.slice(0, 160);
}
