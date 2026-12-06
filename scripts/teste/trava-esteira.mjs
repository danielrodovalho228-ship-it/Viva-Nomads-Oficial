#!/usr/bin/env node
/*
  E1271 PR 1 — a trava da esteira (ESPEC-E1271 v2, P1.2, A1/A1b). O primeiro passo do job de testes da Action
  "Aplicar migrações": sem um segredo TESTE_* o job fica VERMELHO (nunca é saltado: saltar deixaria produção correr sem a
  prova); com o host do banco de testes igual ao de produção recusa (a prova correria em produção). Compara só os hosts e
  nunca os imprime.
*/
import { fileURLToPath } from "node:url";

/** Os segredos de que o job de testes precisa no PR 1 (o banco, o projeto e a chave pública da fumaça). */
// E1271 PR 2: TESTE_SENHA, para a fumaça entrar com o elenco.
export const SEGREDOS_TESTE = ["TESTE_SUPABASE_DB_URL", "TESTE_SUPABASE_URL", "TESTE_SUPABASE_ANON_KEY", "TESTE_SENHA"];

const hostDe = (url) => {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
};

/**
 * O projecto Supabase de um endereço do banco: no pooler vem no utilizador (postgres.<ref>), na ligação directa vem no
 * host (db.<ref>.supabase.co). null quando não se reconhece (cai-se então na comparação do host).
 */
const projetoDe = (url) => {
  try {
    const u = new URL(url);
    const doUtilizador = /^[a-z_]+\.([a-z0-9]+)$/i.exec(decodeURIComponent(u.username));
    if (doUtilizador && /\.pooler\.supabase\.com$/i.test(u.hostname)) return doUtilizador[1].toLowerCase();
    const doHost = /^db\.([a-z0-9]+)\.supabase\.co$/i.exec(u.hostname);
    return doHost ? doHost[1].toLowerCase() : null;
  } catch {
    return null;
  }
};

/** As recusas (vazio = passa). */
export function travaDaEsteira(env) {
  const erros = [];
  const faltam = SEGREDOS_TESTE.filter((s) => !env[s]);
  if (faltam.length) erros.push(`faltam os segredos ${faltam.join(", ")} (Settings → Secrets and variables → Actions): o job de testes não salta, fica vermelho, e produção não corre`);
  // Um valor colado com Enter no fim chega ao psql como "postgres\n" (a corrida 2 do PREPARAR): vermelho já aqui.
  const sujos = SEGREDOS_TESTE.filter((s) => env[s] && env[s] !== env[s].trim());
  if (sujos.length) erros.push(`os segredos ${sujos.join(", ")} têm espaço ou quebra de linha no início ou no fim: grave-os de novo sem Enter no fim`);
  const teste = hostDe(env.TESTE_SUPABASE_DB_URL ?? "");
  const producao = hostDe(env.SUPABASE_DB_URL ?? "");
  if (env.TESTE_SUPABASE_DB_URL && !teste) erros.push("TESTE_SUPABASE_DB_URL não é um endereço válido");
  const pTeste = projetoDe(env.TESTE_SUPABASE_DB_URL ?? "");
  const pProducao = projetoDe(env.SUPABASE_DB_URL ?? "");
  // Com o projecto dos dois lados decide o projecto (o host do pooler é partilhado na região); senão, o host.
  const mesmo = pTeste && pProducao ? pTeste === pProducao : teste && producao && teste === producao;
  if (mesmo) erros.push("TESTE_SUPABASE_DB_URL aponta para o mesmo host ou projeto que SUPABASE_DB_URL (produção): recusado");
  return erros;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  // --so-host: só a recusa do host de produção (a preparação do banco precisa só do TESTE_SUPABASE_DB_URL).
  const erros = process.argv.includes("--so-host") ? travaDaEsteira({ ...Object.fromEntries(SEGREDOS_TESTE.map((s) => [s, "x"])), SUPABASE_DB_URL: process.env.SUPABASE_DB_URL, TESTE_SUPABASE_DB_URL: process.env.TESTE_SUPABASE_DB_URL }) : travaDaEsteira(process.env);
  for (const e of erros) console.error(`::error::${e}`);
  if (erros.length) process.exit(1);
  console.log(process.argv.includes("--so-host") ? "✓ o banco de testes não está no host de produção" : "✓ a trava da esteira: os segredos do ambiente de testes existem e o banco não é o de produção");
}
