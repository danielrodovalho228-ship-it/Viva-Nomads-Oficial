/*
  E1271 — a trava da esteira compara o PROJECTO, não só o host (ORDEM-DUET 1521). No pooler do Supabase o host é da
  região (aws-N-<região>.pooler.supabase.com) e o projecto vai no utilizador (postgres.<ref>); na ligação directa vai no
  host (db.<ref>.supabase.co). E recusa um segredo TESTE_* com espaço ou quebra de linha no início ou no fim (a corrida 2
  do PREPARAR: "database "postgres\n" does not exist"). Nunca imprime host, ref nem valor.
  Roda: node --test tests/teste/trava-projeto.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { travaDaEsteira } from "../../scripts/teste/trava-esteira.mjs";

const pooler = (ref: string, n = 2) => `postgresql://postgres.${ref}:senha@aws-${n}-us-east-1.pooler.supabase.com:5432/postgres`;
const directo = (ref: string) => `postgresql://postgres:senha@db.${ref}.supabase.co:5432/postgres`;
const base = { TESTE_SUPABASE_URL: "https://t.supabase.co", TESTE_SUPABASE_ANON_KEY: "chave", TESTE_SENHA: "uma-senha-de-teste-16" };
const sem = (e: string[]) => e.join("\n");

test("P1 — o mesmo host de pooler, projectos diferentes: passa", () => {
  assert.deepEqual(travaDaEsteira({ ...base, SUPABASE_DB_URL: pooler("producaoaaaa"), TESTE_SUPABASE_DB_URL: pooler("testebbbbbb") }), []);
});

test("P2 — o mesmo projecto pelo pooler, mesmo noutro host de pooler: recusa, sem imprimir ref nem host", () => {
  const e = travaDaEsteira({ ...base, SUPABASE_DB_URL: pooler("mesmoref", 0), TESTE_SUPABASE_DB_URL: pooler("mesmoref", 2) });
  assert.ok(e.some((m) => /mesmo host ou projeto/.test(m)), sem(e));
  assert.ok(!sem(e).includes("mesmoref") && !sem(e).includes("pooler.supabase"), sem(e));
});

test("P2b — o ref no utilizador em maiúsculas é o mesmo projecto", () => {
  const e = travaDaEsteira({ ...base, SUPABASE_DB_URL: directo("refz"), TESTE_SUPABASE_DB_URL: pooler("REFZ") });
  assert.ok(e.some((m) => /mesmo host ou projeto/.test(m)), sem(e));
});

test("P3 — o mesmo projecto, directo × pooler (nos dois sentidos): recusa", () => {
  for (const [p, t] of [[directo("refx"), pooler("refx")], [pooler("refx"), directo("refx")]]) {
    const e = travaDaEsteira({ ...base, SUPABASE_DB_URL: p, TESTE_SUPABASE_DB_URL: t });
    assert.ok(e.some((m) => /mesmo host ou projeto/.test(m)), sem(e));
    assert.ok(!sem(e).includes("refx"), sem(e));
  }
});

test("P4 — sem ref reconhecível de um dos lados: cai na comparação do host, como antes", () => {
  const igual = travaDaEsteira({ ...base, SUPABASE_DB_URL: "postgresql://a:b@h.exemplo:5432/x", TESTE_SUPABASE_DB_URL: "postgresql://c:d@h.exemplo:6543/y" });
  assert.ok(igual.some((m) => /mesmo host/.test(m)));
  assert.deepEqual(travaDaEsteira({ ...base, SUPABASE_DB_URL: "postgresql://a:b@h1.exemplo:5432/x", TESTE_SUPABASE_DB_URL: "postgresql://a:b@h2.exemplo:5432/x" }), []);
  // um lado com ref e o outro sem: só o host decide
  assert.deepEqual(travaDaEsteira({ ...base, SUPABASE_DB_URL: "postgresql://a:b@h1.exemplo:5432/x", TESTE_SUPABASE_DB_URL: pooler("refy") }), []);
});

test("P5 — um segredo TESTE_* com espaço ou quebra de linha no início ou no fim: recusa, nomeando-o, sem mostrar o valor", () => {
  const ok = { ...base, SUPABASE_DB_URL: pooler("producaoaaaa"), TESTE_SUPABASE_DB_URL: pooler("testebbbbbb") };
  for (const nome of ["TESTE_SUPABASE_DB_URL", "TESTE_SUPABASE_URL", "TESTE_SUPABASE_ANON_KEY", "TESTE_SENHA"] as const) {
    for (const sujo of [`${ok[nome]}\n`, `${ok[nome]}\r\n`, ` ${ok[nome]}`, `${ok[nome]} `, `\t${ok[nome]}`]) {
      const e = travaDaEsteira({ ...ok, [nome]: sujo });
      assert.ok(e.some((m) => m.includes(nome) && /espaço ou quebra de linha/.test(m)), `${nome} ${JSON.stringify(sujo.slice(-2))}: ${sem(e)}`);
      assert.ok(!sem(e).includes(ok[nome].trim()), "não mostra o valor");
    }
  }
  assert.deepEqual(travaDaEsteira(ok), []);
});
