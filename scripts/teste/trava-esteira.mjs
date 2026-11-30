#!/usr/bin/env node
/*
  E1271 PR 1 — a trava da esteira (ESPEC-E1271 v2, P1.2, A1/A1b). O primeiro passo do job de testes da Action
  "Aplicar migrações": sem um segredo TESTE_* o job fica VERMELHO (nunca é saltado: saltar deixaria produção correr sem a
  prova); com o host do banco de testes igual ao de produção recusa (a prova correria em produção). Compara só os hosts e
  nunca os imprime.
*/
import { fileURLToPath } from "node:url";

/** Os segredos de que o job de testes precisa no PR 1 (o banco, o projeto e a chave pública da fumaça). */
export const SEGREDOS_TESTE = ["TESTE_SUPABASE_DB_URL", "TESTE_SUPABASE_URL", "TESTE_SUPABASE_ANON_KEY"];

const hostDe = (url) => {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
};

/** As recusas (vazio = passa). */
export function travaDaEsteira(env) {
  const erros = [];
  const faltam = SEGREDOS_TESTE.filter((s) => !env[s]);
  if (faltam.length) erros.push(`faltam os segredos ${faltam.join(", ")} (Settings → Secrets and variables → Actions): o job de testes não salta, fica vermelho, e produção não corre`);
  const teste = hostDe(env.TESTE_SUPABASE_DB_URL ?? "");
  const producao = hostDe(env.SUPABASE_DB_URL ?? "");
  if (env.TESTE_SUPABASE_DB_URL && !teste) erros.push("TESTE_SUPABASE_DB_URL não é um endereço válido");
  if (teste && producao && teste === producao) erros.push("TESTE_SUPABASE_DB_URL aponta para o mesmo host que SUPABASE_DB_URL (produção): recusado");
  return erros;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  // --so-host: só a recusa do host de produção (a preparação do banco precisa só do TESTE_SUPABASE_DB_URL).
  const erros = process.argv.includes("--so-host") ? travaDaEsteira({ ...Object.fromEntries(SEGREDOS_TESTE.map((s) => [s, "x"])), SUPABASE_DB_URL: process.env.SUPABASE_DB_URL, TESTE_SUPABASE_DB_URL: process.env.TESTE_SUPABASE_DB_URL }) : travaDaEsteira(process.env);
  for (const e of erros) console.error(`::error::${e}`);
  if (erros.length) process.exit(1);
  console.log(process.argv.includes("--so-host") ? "✓ o banco de testes não está no host de produção" : "✓ a trava da esteira: os segredos do ambiente de testes existem e o banco não é o de produção");
}
