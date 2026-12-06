#!/usr/bin/env node
/*
  E1271 PR 2 — o Auth do projeto de testes (ESPEC-E1271 v2, P2.4), pela API de gestão do Supabase: põe e confere
    - mailer_autoconfirm ligado (as confirmações por e-mail desligadas: só há contas .test, que nunca recebem nada);
    - disable_signup ligado (o cadastro público fechado);
    - mailer_otp_length = TAMANHO_CODIGO (E1280: o projecto novo gera 8 dígitos por defeito; produção, o laboratório, as
      templates e a tela "Digite o código" usam 6 — com 8, o envio do código lançava e a caixa ficava vazia).
  Lê a configuração DE VOLTA e falha se alguma não estiver como deve (S11). Nunca imprime o token.

  Uso: TESTE_SUPABASE_URL=https://<ref>.supabase.co TESTE_SUPABASE_ACCESS_TOKEN=… node scripts/teste/auth-teste.mjs
*/
import { fileURLToPath } from "node:url";
import { TAMANHO_CODIGO } from "../../src/lib/seguranca/codigo-acesso.ts";

export const AUTH_ESPERADO = { disable_signup: true, mailer_autoconfirm: true, mailer_otp_length: TAMANHO_CODIGO };

/** O ref do projeto a partir do endereço da API (<ref>.supabase.co). */
export function refDoProjeto(url) {
  try {
    const m = /^([a-z0-9]+)\.supabase\.co$/i.exec(new URL(url).hostname);
    return m ? m[1].toLowerCase() : null;
  } catch {
    return null;
  }
}

/** As diferenças entre a configuração lida e a esperada (vazio = certo). Só um true booleano conta como ligado; o comprimento, só o número exacto. */
export function conferirAuth(config) {
  return Object.entries(AUTH_ESPERADO)
    .filter(([chave, valor]) => (config ?? {})[chave] !== valor)
    .map(([chave, valor]) =>
      typeof valor === "boolean" ? `${chave} não está ligado no Auth do projeto de testes` : `${chave} não está em ${valor} no Auth do projeto de testes`,
    );
}

/**
 * Põe as chaves e lê de volta.
 * @param {{ ref: string, token: string, fetch?: (url: string, init?: { method?: string, headers?: Record<string, string>, body?: string }) => Promise<Response> }} p
 * @returns {Promise<string[]>} as falhas (vazio = certo)
 */
export async function configurarAuth({ ref, token, fetch: buscar = fetch }) {
  const url = `https://api.supabase.com/v1/projects/${ref}/config/auth`;
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  try {
    const p = await buscar(url, { method: "PATCH", headers, body: JSON.stringify(AUTH_ESPERADO) });
    if (!p.ok) return [`a API de gestão recusou a escrita (${p.status})`];
    const g = await buscar(url, { method: "GET", headers });
    if (!g.ok) return [`a API de gestão recusou a leitura (${g.status})`];
    return conferirAuth(await g.json().catch(() => null));
  } catch (e) {
    return [`a API de gestão falhou: ${e instanceof Error ? e.message.split("\n")[0] : "erro"}`];
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const ref = refDoProjeto(process.env.TESTE_SUPABASE_URL ?? "");
  const token = process.env.TESTE_SUPABASE_ACCESS_TOKEN ?? "";
  const erros = [];
  if (!ref) erros.push("TESTE_SUPABASE_URL não é um endereço <ref>.supabase.co");
  if (!token) erros.push("falta TESTE_SUPABASE_ACCESS_TOKEN");
  if (!erros.length) erros.push(...(await configurarAuth({ ref, token })));
  for (const e of erros) console.error(`::error::Auth: ${e}`);
  if (erros.length) process.exit(1);
  console.log(`✓ Auth do projeto de testes: cadastro público fechado, sem confirmação por e-mail e código de ${TAMANHO_CODIGO} dígitos (lido de volta)`);
}
