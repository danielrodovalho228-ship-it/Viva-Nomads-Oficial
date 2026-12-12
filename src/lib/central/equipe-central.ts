/**
 * Central da equipe, fatia 3b (mockup central-equipe-sequencia-completa, "Pessoas da equipe e permissões", aprovado pelo
 * Daniel em 12/12/2026). Só leitura: quem é da equipe (profiles.role = 'admin'), o papel de cada um e o que ele pode.
 * Hoje há dois papéis: o admin (tudo) e o observador da QA (profiles.qa_admin, 0252: lê, não escreve). Dar e tirar
 * acesso, e papéis novos, não se fazem aqui (decisão do Gerente, nas Dúvidas do PR).
 */
export const TEXTO_EQUIPE_CONTEXTO = "Quem entra na Central, e o que cada pessoa pode fazer nela.";
export const TEXTO_EQUIPE_NOTA = "Esta lista só mostra. Dar ou tirar acesso não se faz aqui.";

export interface PapelNaEquipe {
  papel: "Admin" | "Observador";
  pode: string;
}

export function papelNaEquipe(p: { qa_admin: boolean | null }): PapelNaEquipe {
  return p.qa_admin === true
    ? { papel: "Observador", pode: "Vê as filas e a saúde. Não decide nada." }
    : { papel: "Admin", pode: "Tudo, incluindo permissões e dinheiro." };
}

export interface PerfilDaEquipe {
  id: string;
  full_name: string | null;
  qa_admin: boolean | null;
  is_teste: boolean | null;
}

export interface LinhaDaEquipe extends PapelNaEquipe {
  id: string;
  nome: string;
  teste: boolean;
}

/** Os admins antes dos observadores; dentro de cada papel, por nome. */
export function linhasDaEquipe(perfis: readonly PerfilDaEquipe[]): LinhaDaEquipe[] {
  return perfis
    .map((p) => ({ id: p.id, nome: p.full_name?.trim() || "Conta sem nome", ...papelNaEquipe(p), teste: p.is_teste === true }))
    .sort((a, b) => (a.papel === b.papel ? a.nome.localeCompare(b.nome, "pt-BR") : a.papel === "Admin" ? -1 : 1));
}
