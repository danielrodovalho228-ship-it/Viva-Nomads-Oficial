/*
  Central da equipe, fatia 4e: a migração 0405 alarga o registo de acções (0396) com caso_consultado e caso_exportado
  (sem motivo) e o alvo contrato. O que conta:
   - as listas novas são, letra a letra, as de src/lib/central/registo-acoes.ts, e contêm as da 0396 inteiras;
   - a regra do motivo não muda (a 0405 não toca na restrição do motivo);
   - o aplicar leva as mesmas instruções; o rollback volta às listas da 0396 sem apagar nada ("not valid").
  Roda: node --test tests/migracoes/rasto-central-0405.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { ACOES_REGISTO, ALVOS_REGISTO } from "../../src/lib/central/registo-acoes.ts";

const MIG = "supabase/migrations/0405_rasto_central.sql";
const APLICAR = "supabase/producao/aplicar-0405.sql";
const ROLLBACK = "supabase/producao/rollback/0405_rollback.sql";
const MIG_0396 = "supabase/migrations/0396_registo_acoes_equipe.sql";
const ler = (p: string) => {
  assert.ok(existsSync(p), `falta ${p}`);
  return readFileSync(p, "utf8");
};
const semComentarios = (t: string) => t.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n").trim();
const lista = (sql: string, re: RegExp) => {
  const m = sql.match(re);
  assert.ok(m, `não achei ${re}`);
  return m[1].split(",").map((s) => s.trim().replace(/^'|'$/g, "")).sort();
};
const RE_ACAO = /registo_acoes_equipe_acao_chk check \(acao in \(([^)]*)\)\)/;
const RE_ALVO = /registo_acoes_equipe_alvo_chk check \(alvo_tipo in \(([^)]*)\)\)/;

test("as listas novas batem com o código e contêm as da 0396 inteiras, mais as duas acções e o alvo contrato", () => {
  const sql = ler(MIG);
  const acoes = lista(sql, RE_ACAO);
  const alvos = lista(sql, RE_ALVO);
  assert.deepEqual(acoes, Object.keys(ACOES_REGISTO).sort());
  assert.deepEqual(alvos, Object.keys(ALVOS_REGISTO).sort());
  const antes = ler(MIG_0396);
  assert.deepEqual(acoes.filter((a) => !lista(antes, RE_ACAO).includes(a)), ["caso_consultado", "caso_exportado"]);
  assert.deepEqual(alvos.filter((a) => !lista(antes, RE_ALVO).includes(a)), ["contrato"]);
  assert.equal(ACOES_REGISTO.caso_consultado.exigeMotivo, false);
  assert.equal(ACOES_REGISTO.caso_exportado.exigeMotivo, false);
});

test("a 0405 só refaz as duas listas: não toca no motivo, nos gatilhos nem na função; não mexe em dados", () => {
  const sql = semComentarios(ler(MIG));
  assert.doesNotMatch(sql, /motivo_chk|create trigger|create or replace function|insert into|update public|delete from|truncate/);
  assert.match(sql, /drop constraint if exists registo_acoes_equipe_acao_chk;/);
  assert.match(sql, /drop constraint if exists registo_acoes_equipe_alvo_chk;/);
});

test("o aplicar leva as mesmas instruções; o rollback volta às listas da 0396 sem apagar nada", () => {
  const a = ler(APLICAR);
  assert.match(a, /^begin;$/m);
  assert.match(a, /^commit;$/m);
  assert.ok(a.includes(semComentarios(ler(MIG))), "o aplicar leva a migração tal e qual");
  assert.match(a, /select '20261212000405', '0405_rasto_central'\s+where not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261212000405'\);/);
  const r = ler(ROLLBACK);
  const antes = ler(MIG_0396);
  assert.deepEqual(lista(r, /registo_acoes_equipe_acao_chk check \(acao in \(([^)]*)\)\) not valid;/), lista(antes, RE_ACAO));
  assert.deepEqual(lista(r, /registo_acoes_equipe_alvo_chk check \(alvo_tipo in \(([^)]*)\)\) not valid;/), lista(antes, RE_ALVO));
  assert.match(r, /delete from supabase_migrations\.schema_migrations where version = '20261212000405';/);
  assert.doesNotMatch(semComentarios(r), /delete from public\.registo_acoes_equipe|truncate/, "o registo não se apaga");
});
