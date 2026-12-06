#!/usr/bin/env node
/*
  E1271 PR 1 — a guarda de deriva do ambiente de testes (ESPEC-E1271 v2, P1.3). Compara o banco de testes com o
  repositório, em três pontos:
    1. o registo das migrações (supabase_migrations.schema_migrations), a partir da 0076 — a mesma fronteira do
       aplicar-migracoes.sh (as anteriores foram aplicadas à mão, sem registo): nem a mais nem a menos;
    2. o corpo de cada função do repositório (o prosrc do banco contra o corpo da ÚLTIMA definição, os dois normalizados
       como na guarda da base declarada do E1270): igual, e a função tem de existir;
    3. os gatilhos e as políticas: no esquema public, nem a mais nem a menos; nos outros esquemas (auth, storage), os do
       repositório têm de existir (o Supabase cria lá os seus próprios, que não são do repositório).
  O estado esperado é o das migrações e, a seguir, o do alinhamento com produção (supabase/lab/alinhar-producao.sql).
  Só lê. Nunca imprime a URL do banco.

  Uso: TESTE_SUPABASE_DB_URL=… node scripts/teste/deriva.mjs   (sai com 1 e nomeia o que diverge)
*/
import { fileURLToPath } from "node:url";
import { estadoDoRepositorio, tokenizar, tiposDosParametros } from "../migracoes/base-declarada.mjs";

export const MINIMA = "0076";
const ALINHAMENTO = "supabase/lab/alinhar-producao.sql";

/** O registo em NNNN_nome, venha ele de produção (nome já NNNN_…) ou da CLI do Supabase (versão + nome). */
export function normalizarRegisto(version, name) {
  return /^\d{4}_/.test(name ?? "") ? name : `${String(version).slice(-4)}_${name}`;
}

/** O corpo de uma função normalizado: sem comentários (fora das aspas), minúsculas e espaços colapsados no código. */
export function normalizarCorpo(corpo) {
  let s = "";
  for (const t of tokenizar(corpo ?? "")) {
    if (t.tipo === "comentario") continue;
    if (t.tipo === "texto") s += t.s;
    else s += t.s.toLowerCase().replace(/[ \t\r\f\v]+/g, " ");
  }
  return s
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");
}

/** O corpo entre as aspas de dólar de um create function (o que o Postgres guarda no prosrc). */
export function corpoDoCreate(cru) {
  const m = /\bas\s+(\$[A-Za-z_]*\$)([\s\S]*?)\1/i.exec(cru);
  return m ? m[2] : null;
}

/** O estado que o banco de testes deve ter, a partir do repositório. */
export function estadoEsperado(raiz = ".") {
  const e = estadoDoRepositorio({ raiz, extras: [ALINHAMENTO] });
  const funcoes = new Map();
  for (const [id, f] of e.funcoes) {
    const corpo = corpoDoCreate(f.cru ?? "");
    if (corpo !== null) funcoes.set(id, normalizarCorpo(corpo));
  }
  return { migracoes: e.migracoes, funcoes, gatilhos: new Set(e.gatilhos.keys()), politicas: new Set(e.politicas.keys()) };
}

/**
 * As políticas que uma migração cria por format() num laço (o nome não está escrito no SQL, a leitura estática não as
 * vê). Declaradas aqui, com a migração de origem; uma política a mais que não case com nenhuma continua deriva.
 */
export const POLITICAS_DINAMICAS = [
  { migracao: "0253", re: /^politica:[a-z0-9_]+\."qa_observador: nao escreve \((insert|update|delete)\)"$/ },
  { migracao: "0190", re: /^politica:(parceiro_servicos|parceiro_galeria|parceiro_agenda)\.\1_le(_publico)?$/ },
];

const esquemaDe = (id) => (id.startsWith("trigger ") ? id.split(" on ")[1].split(".")[0] : /^politica:([a-z0-9_]+)\.([a-z0-9_]+)\./.test(id) ? id.slice(9).split(".")[0] : "public");

/**
 * As diferenças entre o repositório e o banco (vazio = sem deriva).
 * @param {{ repo: { migracoes: string[], funcoes: Map<string, string>, gatilhos: Set<string>, politicas: Set<string> },
 *   banco: { registos: { version: string, name: string }[], funcoes: { id: string, corpo: string }[], gatilhos: string[], politicas: string[] },
 *   minima?: string }} p
 * @returns {string[]}
 */
export function compararDeriva({ repo, banco, minima = MINIMA }) {
  const d = [];
  const esperadas = new Set(repo.migracoes.filter((m) => m.slice(0, 4) >= minima));
  const registadas = new Set(banco.registos.map((r) => normalizarRegisto(r.version, r.name)).filter((m) => m.slice(0, 4) >= minima));
  for (const m of esperadas) if (!registadas.has(m)) d.push(`registo: falta a migração ${m}`);
  for (const m of registadas) if (!esperadas.has(m)) d.push(`registo: a migração ${m} está no banco e não no repositório`);

  const noBanco = new Map(banco.funcoes.map((f) => [f.id, f.corpo]));
  for (const [id, corpo] of repo.funcoes) {
    if (!noBanco.has(id)) d.push(`função: falta a função ${id}`);
    else if (noBanco.get(id) !== corpo) d.push(`função: ${id} com o corpo diferente da última definição do repositório`);
  }

  // O repositório lê os nomes em minúsculas; o banco guarda as maiúsculas de um nome entre aspas. Compara sem elas.
  const min = (xs) => new Set([...xs].map((x) => x.toLowerCase()));
  for (const [tipo, esperado, real] of [
    ["gatilho", min(repo.gatilhos), min(banco.gatilhos)],
    ["política", min(repo.politicas), min(banco.politicas)],
  ]) {
    for (const x of esperado) if (!real.has(x)) d.push(`${tipo}: falta ${x}`);
    for (const x of real)
      if (!esperado.has(x) && esquemaDe(x) === "public" && !POLITICAS_DINAMICAS.some((p) => p.re.test(x))) d.push(`${tipo}: ${x} está no banco e não no repositório`);
  }
  return d;
}

const idPolitica = (esquema, tabela, nome) => {
  const t = esquema && esquema !== "public" ? `${esquema}.${tabela}` : tabela;
  return `politica:${t}.${/^[a-z0-9_]+$/.test(nome) ? nome : `"${nome}"`}`;
};

/** Lê o catálogo do banco (só leitura). */
export async function lerBanco(url) {
  const { default: postgres } = await import("postgres");
  const sql = postgres(url, { max: 1, onnotice: () => undefined, prepare: false });
  try {
    const registos = await sql`select version, name from supabase_migrations.schema_migrations`;
    const fs = await sql`select p.proname as nome, pg_get_function_identity_arguments(p.oid) as args, p.prosrc as corpo
                           from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'`;
    const gs = await sql`select t.tgname as nome, n.nspname as esquema, c.relname as tabela
                           from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
                          where not t.tgisinternal`;
    const ps = await sql`select schemaname as esquema, tablename as tabela, policyname as nome from pg_policies`;
    return {
      registos: registos.map((r) => ({ version: r.version, name: r.name })),
      funcoes: fs.map((f) => ({ id: `public.${f.nome}(${tiposDosParametros(f.args).join(", ")})`, corpo: normalizarCorpo(f.corpo) })),
      gatilhos: gs.map((g) => `trigger ${g.nome} on ${g.esquema}.${g.tabela}`),
      politicas: ps.map((p) => idPolitica(p.esquema, p.tabela, p.nome)),
    };
  } finally {
    await sql.end();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  // t1826 A4: sai pelo process.exitCode, nunca por process.exit() — com o pipe cheio, as linhas do stderr ficam em fila
  // e o process.exit() cortava-as (a saída chegava truncada ao laboratório). Assim a fila escoa antes de o processo sair.
  const url = process.env.TESTE_SUPABASE_DB_URL;
  if (!url) {
    console.error("✗ Falta TESTE_SUPABASE_DB_URL.");
    process.exitCode = 1;
  } else {
    const diferencas = compararDeriva({ repo: estadoEsperado("."), banco: await lerBanco(url) });
    for (const x of diferencas) console.error(`✗ ${x}`);
    if (diferencas.length) process.exitCode = 1;
    else console.log("✓ o banco de testes é igual ao repositório (registo, funções, gatilhos, políticas)");
  }
}
