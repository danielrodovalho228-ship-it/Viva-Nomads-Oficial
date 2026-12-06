import type { createAdminClient } from "../supabase/admin.ts";
import { cadastroFechado } from "../integracoes.ts";
import { emailNoPadrao } from "../qa/entrar.ts";
import { DOMINIO_TESTE } from "../email-dominio.ts";

/*
  E1271 PR 2 — o cadastro fechado (ESPEC-E1271 v2, P2.5, Anexo A e forma final). Com CADASTRO_FECHADO=on (que nunca
  vale em produção: S12), nenhuma conta nasce fora da semente:
    - o código de entrada nunca cria uma conta; para um e-mail sem conta responde o mesmo { ok: true } neutro de hoje;
    - a porta de QA só cria contas em @teste.vivanomads.test;
    - nenhuma ligação mágica sai para um e-mail sem conta. O generateLink magiclink do Supabase CRIA uma conta por
      confirmar para um e-mail novo mesmo com o cadastro desligado (Anexo A), por isso as três chamadas passam por um
      ponto único que confere a conta ANTES de chamar o Auth.
  Sem a chave (e sempre em produção), tudo faz exactamente o que fazia.
  Sem "server-only": as peças são puras sobre o cliente de serviço que recebem, para os testes as correrem.
*/

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;
type ResultadoLink = Awaited<ReturnType<Admin["auth"]["admin"]["generateLink"]>>;

export { DOMINIO_TESTE };

/** O e-mail como o Auth o guarda: sem espaços nas pontas e em minúsculas. */
export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Há um perfil com este e-mail? Igualdade com o valor normalizado (nunca ilike: o % e o _ do texto escrito seriam
 * curingas). O profiles.email nasce do auth.users.email, que o Auth guarda em minúsculas.
 */
export async function contaExistePorEmail(admin: Admin, email: string): Promise<boolean> {
  const { data } = await admin.from("profiles").select("id").eq("email", normalizarEmail(email)).maybeSingle();
  return !!data;
}

/**
 * O ponto único das ligações mágicas (código por e-mail, porta de QA, "Continuar no celular"). Com o cadastro fechado
 * e sem conta: nenhuma chamada ao Auth, semConta = true (quem chama responde neutro).
 */
export async function linkMagicoParaContaExistente(admin: Admin, email: string): Promise<ResultadoLink & { semConta: boolean }> {
  const fechado = cadastroFechado();
  if (fechado && !(await contaExistePorEmail(admin, email))) {
    return { data: null, error: null, semConta: true } as unknown as ResultadoLink & { semConta: boolean };
  }
  // Com o cadastro fechado, o Auth recebe o mesmo e-mail normalizado que foi conferido (nunca " Ana@X "); sem a chave,
  // exactamente o que veio (produção igual a hoje).
  const r = await admin.auth.admin.generateLink({ type: "magiclink", email: fechado ? normalizarEmail(email) : email });
  return { ...r, semConta: false };
}

/** A porta de QA pode criar esta conta? O padrão de sempre e, com o cadastro fechado, só no domínio de testes. */
export function qaPodeCriarConta(email: string, padrao: string | undefined | null): boolean {
  if (!emailNoPadrao(email, padrao)) return false;
  if (!cadastroFechado()) return true;
  const partes = normalizarEmail(email).split("@");
  return partes.length === 2 && partes[1] === DOMINIO_TESTE;
}

type Enviar = (admin: Admin, email: string, novo: boolean) => Promise<boolean>;
const FALHA = { ok: false, error: "Não foi possível enviar o código agora." } as const;

/**
 * O código de entrada com as integrações simuladas (o laboratório e o ambiente de testes): a conta nasce pelo cliente
 * de serviço e o código sai por um e-mail nosso. Com o cadastro fechado nunca cria: sem conta, a resposta neutra de
 * hoje, sem criar nem enviar nada.
 */
export async function codigoSimulado(p: { admin: Admin; email: string; indicacao: string | null; enviar: Enviar }): Promise<{ status: number; body: Record<string, unknown> }> {
  const { admin, email, indicacao, enviar } = p;
  if (cadastroFechado()) {
    if (!(await contaExistePorEmail(admin, email))) return { status: 200, body: { ok: true } };
    return (await enviar(admin, email, false)) ? { status: 200, body: { ok: true } } : { status: 503, body: FALHA };
  }
  const { error } = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: indicacao ? { referred_by: indicacao } : {} });
  // Conta que já existe: segue igual (resposta neutra).
  if (error && !/already|registered|exists/i.test(error.message)) return { status: 503, body: FALHA };
  // Conta nova → modelo "Confirm signup"; já existia → "Magic link" (o que o Supabase escolheria).
  if (!(await enviar(admin, email, !error))) return { status: 503, body: FALHA };
  return { status: 200, body: { ok: true } };
}
