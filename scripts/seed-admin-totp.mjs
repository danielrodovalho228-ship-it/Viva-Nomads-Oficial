import { appendFileSync } from "node:fs";
import { ativarTotp } from "./lab/totp.mjs";
import { recusaDaBaseDeProducao } from "./seed-guardas.mjs";

/**
 * Segundo fator da admin de teste da base de TESTE (ORDEM-DUET-2007 ponto 2 / ORDEM-DUET-2010).
 * Nenhum segredo novo gravado: o Supabase gera o segredo do fator no mfa.enroll (não deixa escolhê-lo),
 * por isso o seed faz como o do laboratório (scripts/lab/seed-lab.mjs) — apaga os fatores TOTP antigos
 * da conta, inscreve e verifica um novo, e entrega o segredo à suíte no MESMO job (GITHUB_ENV, mascarado).
 * As corridas da E2E da prévia são em série (concurrency e2e-previa-contas-de-teste), sem corrida entre PRs.
 *
 * @param {{ admin: any, criarCliente: () => any, userId: string, email: string, senha: string, url: string, env?: Record<string, string | undefined> }} p
 * @returns {Promise<string>} o segredo base32 do fator verificado
 */
export async function garantirTotpDaAdminDeTeste({ admin, criarCliente, userId, email, senha, url, env = process.env }) {
  const recusa = recusaDaBaseDeProducao(url, env);
  if (recusa) throw new Error(`2FA da admin de teste: recusado (${recusa}).`);
  if (!userId || !email || !senha) throw new Error("2FA da admin de teste: falta a conta da admin de teste.");
  const { data, error } = await admin.auth.admin.mfa.listFactors({ userId });
  if (error) throw new Error(`2FA da admin de teste: listar fatores: ${error.message}`);
  for (const f of data?.factors ?? []) {
    if (f.factor_type !== "totp") continue;
    const { error: e } = await admin.auth.admin.mfa.deleteFactor({ id: f.id, userId });
    if (e) throw new Error(`2FA da admin de teste: apagar fator antigo: ${e.message}`);
  }
  return ativarTotp(criarCliente(), email, senha);
}

/** Mascara o segredo no log do Actions e entrega-o aos passos seguintes do job (a suíte lê TESTES_ADMIN_TOTP_SEGREDO). */
export function entregarSegredoASuite(segredo, githubEnv, escrever = (l) => console.log(l)) {
  escrever(`::add-mask::${segredo}`);
  appendFileSync(githubEnv, `TESTES_ADMIN_TOTP_SEGREDO=${segredo}\n`);
}
