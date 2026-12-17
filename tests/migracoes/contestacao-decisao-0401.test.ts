/*
  Central da equipe, fatia 2b (mockup central-equipe-sequencia-completa, tela 5 "Contestações"): decidir a contestação
  passa pelo registo de acções (0396), na mesma transação, e sempre com o motivo (cerca 4).
   - decidir_contestacao(autor, pendência, decisão, motivo): só o servidor executa; só "procedente" ou "improcedente";
     trava a pendência ainda contestada (outra decisão no meio → erro, nada muda); o dono do imóvel nunca decide;
   - escreve "contestacao_decidida" no registo, com o motivo (o registo recusa sem motivo), ANTES de mudar a pendência;
   - grava a decisão, quem, quando e o motivo, que os dois lados leem (coluna nova motivo_decisao, até 500);
   - o aplicar leva a migração tal e qual; o rollback tira a função e a coluna (o registo fica).
  Roda: node --test tests/migracoes/contestacao-decisao-0401.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const MIG = "supabase/migrations/0401_decisao_contestacao_central.sql";
const APLICAR = "supabase/producao/aplicar-0401.sql";
const ROLLBACK = "supabase/producao/rollback/0401_rollback.sql";
const SINAL = "public.decidir_contestacao(p_autor uuid, p_pendencia uuid, p_decisao text, p_motivo text)";
const ler = (p: string) => {
  assert.ok(existsSync(p), `falta ${p}`);
  return readFileSync(p, "utf8");
};
const semComentarios = (t: string) => t.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n").trim();
function funcao(arquivo = MIG) {
  const sql = semComentarios(ler(arquivo));
  const i = sql.indexOf(`create or replace function ${SINAL}`);
  assert.ok(i >= 0, "achei a função decidir_contestacao");
  const abre = sql.indexOf("$f$", i);
  const fecha = sql.indexOf("$f$", abre + 3);
  return { sql, cabeca: sql.slice(i, abre), corpo: sql.slice(abre + 3, fecha) };
}

test("a coluna do motivo da decisão, até 500", () => {
  const { sql } = funcao();
  assert.match(sql, /alter table public\.conforto_pendencias add column if not exists motivo_decisao text;/);
  assert.match(sql, /add constraint conforto_pendencias_motivo_decisao_chk check \(motivo_decisao is null or char_length\(motivo_decisao\) <= 500\)/);
});

test("só o servidor executa", () => {
  const { sql, cabeca } = funcao();
  assert.match(cabeca, /returns bigint/);
  assert.match(cabeca, /security definer set search_path = public/);
  assert.match(sql, /revoke all on function public\.decidir_contestacao\(uuid, uuid, text, text\) from public, anon, authenticated;/);
  assert.match(sql, /grant execute on function public\.decidir_contestacao\(uuid, uuid, text, text\) to service_role;/);
});

test("só procedente ou improcedente; trava a pendência contestada; o dono nunca decide", () => {
  const { corpo } = funcao();
  assert.match(corpo, /if p_decisao is null or p_decisao not in \('procedente', 'improcedente'\) then\s+raise exception/);
  assert.match(corpo, /from public\.conforto_pendencias p\s+join public\.properties pr on pr\.id = p\.property_id\s+where p\.id = p_pendencia and p\.status = 'contestada'\s+for update of p;/);
  assert.match(corpo, /if not found then\s+raise exception 'a contestação já foi decidida' using errcode = 'P0002';/);
  assert.match(corpo, /if r\.owner_id = p_autor then\s+raise exception 'Ninguém decide a contestação do próprio imóvel' using errcode = '42501';/);
});

test("o registo com o motivo antes da mudança; a decisão, quem, quando e o motivo", () => {
  const { corpo } = funcao();
  const registo = corpo.search(/public\.registar_acao_equipe\(\s*p_autor,\s*'contestacao_decidida',\s*'contestacao',\s*p_pendencia::text,\s*left\('Contestação · ' \|\| coalesce\(nullif\(btrim\(r\.title\), ''\), 'imóvel'\), 160\),\s*p_motivo\)/);
  const muda = corpo.indexOf("update public.conforto_pendencias");
  assert.ok(registo >= 0, "chama o registo com contestacao_decidida e o motivo");
  assert.ok(muda > registo, "o registo vem antes da mudança");
  assert.match(corpo.slice(muda), /set status = p_decisao,\s*decidido_em = now\(\),\s*decidido_por = p_autor,\s*motivo_decisao = btrim\(p_motivo\)\s*where id = p_pendencia;/);
  assert.match(corpo, /return v_registo;/);
});

test("o aplicar leva a migração tal e qual; o rollback tira a função e a coluna, e deixa o registo", () => {
  const a = ler(APLICAR);
  assert.match(a, /^begin;$/m);
  assert.match(a, /^commit;$/m);
  assert.equal(funcao(APLICAR).corpo, funcao().corpo, "o mesmo corpo da migração");
  assert.match(semComentarios(a), /add column if not exists motivo_decisao text;/);
  assert.match(a, /select '20261212000401', '0401_decisao_contestacao_central'\s+where not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261212000401'\);/);
  const r = ler(ROLLBACK);
  assert.match(r, /drop function if exists public\.decidir_contestacao\(uuid, uuid, text, text\);/);
  assert.match(r, /alter table public\.conforto_pendencias drop column if exists motivo_decisao;/);
  assert.match(r, /delete from supabase_migrations\.schema_migrations where version = '20261212000401';/);
  assert.doesNotMatch(semComentarios(r), /registo_acoes_equipe/, "o registo não se apaga");
});
