#!/usr/bin/env node
/*
  E1271 PR 1 — a fumaça mínima do job de testes (ESPEC-E1271 v2, P1.2 passo 4; DV2-1 leitura (a)): uma ligação anónima
  ao projeto de testes, com uma leitura pública (o catálogo de garantias, que é público por política). Confere que a API
  responde e devolve uma lista. A fumaça com o elenco (as contas a entrar por senha) entra no PR 2, com a semente.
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

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const falhas = await fumacaMinima({ url: process.env.TESTE_SUPABASE_URL ?? "", chave: process.env.TESTE_SUPABASE_ANON_KEY ?? "" });
  for (const f of falhas) console.error(`::error::fumaça: ${f}`);
  if (falhas.length) process.exit(1);
  console.log("✓ fumaça: a leitura pública do projeto de testes responde");
}
