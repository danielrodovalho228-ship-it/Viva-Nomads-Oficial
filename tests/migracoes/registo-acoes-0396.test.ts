/*
  Central da equipe, fatia 0: a migração 0396 cria o registo de acções da equipe. O que conta:
   - as acções, os alvos e as acções que exigem motivo são, letra a letra, as de src/lib/central/registo-acoes.ts;
   - o banco impede editar e apagar (gatilho antes de update/delete e de truncate, que valem também para a service role);
   - só o admin lê (RLS com is_admin()); ninguém grava direto: só a função registar_acao_equipe, que só o servidor
     executa e que confere que o autor é admin;
   - o aplicar leva a migração tal e qual; o rollback nunca apaga um registo com linhas.
  Roda: node --test tests/migracoes/registo-acoes-0396.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { ACOES_REGISTO, ALVOS_REGISTO } from "../../src/lib/central/registo-acoes.ts";

const MIG = "supabase/migrations/0396_registo_acoes_equipe.sql";
const APLICAR = "supabase/producao/aplicar-0396.sql";
const ROLLBACK = "supabase/producao/rollback/0396_rollback.sql";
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

test("acções, alvos e motivo obrigatório batem com o código", () => {
  const sql = ler(MIG);
  // ASSERÇÃO ALTERADA (Central 4e): a 0405 refaz as listas de acções e de alvos; o código bate com a migração MAIS
  // RECENTE que as define. Antes: as listas da 0396. A regra do motivo continua a ser a da 0396.
  const recente = ler("supabase/migrations/0405_rasto_central.sql");
  assert.deepEqual(lista(recente, /registo_acoes_equipe_acao_chk check \(acao in \(([^)]*)\)\)/), Object.keys(ACOES_REGISTO).sort());
  assert.deepEqual(lista(recente, /registo_acoes_equipe_alvo_chk check \(alvo_tipo in \(([^)]*)\)\)/), Object.keys(ALVOS_REGISTO).sort());
  const exigem = Object.entries(ACOES_REGISTO).filter(([, a]) => a.exigeMotivo).map(([k]) => k).sort();
  assert.deepEqual(lista(sql, /registo_acoes_equipe_motivo_chk check \(acao not in \(([^)]*)\) or motivo is not null\)/), exigem);
  assert.match(sql, /motivo text check \(motivo is null or char_length\(motivo\) between 3 and 500\)/);
});

test("o banco impede editar e apagar: gatilho antes de update ou delete, e antes de truncate", () => {
  const sql = ler(MIG);
  assert.match(sql, /create trigger registo_acoes_equipe_imutavel\s+before update or delete on public\.registo_acoes_equipe\s+for each row/);
  assert.match(sql, /create trigger registo_acoes_equipe_sem_truncate\s+before truncate on public\.registo_acoes_equipe\s+for each statement/);
  assert.match(sql, /raise exception 'o registo de acções não se edita nem se apaga' using errcode = '42501'/);
  // Sem chave estrangeira para a conta: apagar a conta faria um update (set null) ou um delete em cascata no registo.
  assert.doesNotMatch(sql, /references auth\.users/);
});

test("só o admin lê; ninguém grava direto; a função é só do servidor e confere que o autor é admin", () => {
  const sql = ler(MIG);
  assert.match(sql, /alter table public\.registo_acoes_equipe enable row level security;/);
  assert.match(sql, /revoke all on public\.registo_acoes_equipe from public, anon, authenticated;/);
  assert.match(sql, /grant select on public\.registo_acoes_equipe to authenticated;/);
  assert.match(sql, /for select to authenticated using \(public\.is_admin\(\)\)/);
  assert.doesNotMatch(sql, /for (insert|update|delete|all) to authenticated/);
  assert.match(sql, /create or replace function public\.registar_acao_equipe\(p_autor uuid, p_acao text, p_alvo_tipo text, p_alvo_id text, p_alvo_rotulo text, p_motivo text\)/);
  assert.match(sql, /security definer/);
  assert.match(sql, /role = 'admin'/);
  assert.match(sql, /revoke all on function public\.registar_acao_equipe\(uuid, text, text, text, text, text\) from public, anon, authenticated;/);
  assert.match(sql, /grant execute on function public\.registar_acao_equipe\(uuid, text, text, text, text, text\) to service_role;/);
});

test("o aplicar leva a migração tal e qual; o rollback nunca apaga um registo com linhas", () => {
  const ap = ler(APLICAR);
  assert.ok(ap.includes(semComentarios(ler(MIG))), "o aplicar tem de levar a migração tal e qual");
  assert.match(ap, /^begin;/m);
  assert.match(ap.trim(), /commit;$/);
  assert.match(ap, /'20261212000396', '0396_registo_acoes_equipe'/);
  const rb = ler(ROLLBACK);
  assert.match(rb, /if exists \(select 1 from public\.registo_acoes_equipe\) then\s+raise exception/);
  assert.match(rb, /delete from supabase_migrations\.schema_migrations where version = '20261212000396'/);
});
