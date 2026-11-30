#!/usr/bin/env node
/*
  E1271 PR 1 — a fumaça mínima do job de testes (ESPEC-E1271 v2, P1.2 passo 4; DV2-1 leitura (a)): uma ligação anónima
  ao projeto de testes, com uma leitura pública (o catálogo de garantias, que é público por política). Confere que a API
  responde e devolve uma lista. A fumaça com o elenco (fumacaDoElenco) entrou no PR 2, com a semente.
  Nada escreve.
*/
import { fileURLToPath } from "node:url";

/**
 * @param {{ url: string, chave: string, fetch?: (url: string, init: { headers: Record<string, string> }) => Promise<Response> }} p
 * @returns {Promise<string[]>} as falhas (vazio = passa)
 */
export async function fumacaMinima({ url, chave, fetch: buscar = fetch }) {
  const endereco = `${url.replace(/\/+$/, "")}/rest/v1/garantias?select=id&limit=1`;
  try {
    const r = await buscar(endereco, { headers: { apikey: chave, Authorization: `Bearer ${chave}` } });
    if (r.status !== 200) return [`a leitura pública respondeu ${r.status}`];
    const corpo = await r.json().catch(() => null);
    if (!Array.isArray(corpo)) return ["a leitura pública não devolveu uma lista"];
    return [];
  } catch (e) {
    return [`a leitura pública falhou: ${e instanceof Error ? e.message.split("\n")[0] : "erro"}`];
  }
}

/** As contas que a fumaça usa: a equipe que decide e uma persona (o elenco da semente, E1271 PR 2). */
export const CONTAS_DA_FUMACA = ["equipe.decide@teste.vivanomads.test", "ana.lima@teste.vivanomads.test"];

/**
 * A fumaça com o elenco (DV2-1 (a), entra no PR 2 com a semente): cada conta entra por senha e lê o próprio perfil.
 * @param {{ url: string, chave: string, senha: string, fetch?: (url: string, init?: { method?: string, headers?: Record<string, string>, body?: string }) => Promise<Response> }} p
 * @returns {Promise<string[]>} as falhas (vazio = passa)
 */
export async function fumacaDoElenco({ url, chave, senha, fetch: buscar = fetch }) {
  const base = url.replace(/\/+$/, "");
  const falhas = [];
  for (const email of CONTAS_DA_FUMACA) {
    try {
      const t = await buscar(`${base}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: chave, "Content-Type": "application/json" }, body: JSON.stringify({ email, password: senha }) });
      const sessao = t.status === 200 ? await t.json().catch(() => null) : null;
      if (!sessao?.access_token) {
        falhas.push(`${email} não entra por senha (${t.status})`);
        continue;
      }
      const r = await buscar(`${base}/rest/v1/profiles?select=email&email=eq.${encodeURIComponent(email)}`, { headers: { apikey: chave, Authorization: `Bearer ${sessao.access_token}` } });
      const linhas = r.status === 200 ? await r.json().catch(() => null) : null;
      if (!Array.isArray(linhas) || linhas.length !== 1) falhas.push(`${email} não lê o próprio perfil (${r.status})`);
    } catch (e) {
      falhas.push(`${email}: ${e instanceof Error ? e.message.split("\n")[0] : "erro"}`);
    }
  }
  return falhas;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const falhas = await fumacaMinima({ url: process.env.TESTE_SUPABASE_URL ?? "", chave: process.env.TESTE_SUPABASE_ANON_KEY ?? "" });
  if (!falhas.length) falhas.push(...(await fumacaDoElenco({ url: process.env.TESTE_SUPABASE_URL ?? "", chave: process.env.TESTE_SUPABASE_ANON_KEY ?? "", senha: process.env.TESTE_SENHA ?? "" })));
  for (const f of falhas) console.error(`::error::fumaça: ${f}`);
  if (falhas.length) process.exit(1);
  console.log("✓ fumaça: a leitura pública responde e o elenco entra (a equipe e uma persona)");
}
