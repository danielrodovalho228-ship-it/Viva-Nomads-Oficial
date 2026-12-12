/**
 * Central da equipe, fatia 3a — Contas e pessoas (mockup central-equipe-sequencia-completa, tela 6, aprovado pelo
 * Daniel em 12/12/2026). As frases da tela e a busca por nome, e-mail ou telefone. Marcar e desmarcar a conta de teste
 * passa pela função marcar_conta_teste (0402), com o registo de acções.
 */
export const TEXTO_CONTAS_CONTEXTO = "Procurar por nome, e-mail ou telefone. A ficha mostra o estado, não a vida da pessoa.";
export const TEXTO_CONTAS_NOTA = "As conversas entre moradores e proprietários não se abrem aqui. O atendimento lê só as conversas do Fale com a Viva.";

const TERMO_MAX = 80;

/**
 * O filtro "or" da busca de contas: nome ou e-mail com o termo; o telefone só pelos dígitos (4 ou mais). Os caracteres
 * que mudam o filtro (vírgula, parênteses, asterisco, percentagem, barra) saem do termo. Sem termo, null.
 */
export function filtroBuscaConta(q: string | null | undefined): string | null {
  const termo = (q ?? "").replace(/[,()*%\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, TERMO_MAX).trim();
  if (!termo) return null;
  const partes = [`full_name.ilike.%${termo}%`, `email.ilike.%${termo}%`];
  const digitos = (q ?? "").replace(/\D/g, "").slice(0, 20);
  if (digitos.length >= 4) partes.push(`phone.ilike.%${digitos}%`);
  return partes.join(",");
}
