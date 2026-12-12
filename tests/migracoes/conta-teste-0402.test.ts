/*
  Central da equipe, fatia 3a (mockup central-equipe-sequencia-completa, tela 6 "Contas e pessoas" e tela 7 "Registo"):
  marcar e desmarcar uma conta como de teste passa pelo registo de acções (0396), na mesma transação.
   - marcar_conta_teste(autor, perfil, marcar): só o servidor executa; trava o perfil; já no estado pedido, nada muda
     (nem registo) e devolve null;
   - escreve "conta_marcada_teste" ou "conta_desmarcada_teste" ANTES de mudar profiles.is_teste;
   - o aplicar leva a migração tal e qual; o rollback tira a função (o registo fica).
  Roda: node --test tests/migracoes/conta-teste-0402.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const MIG = "supabase/migrations/0402_conta_teste_central.sql";
const APLICAR = "supabase/producao/aplicar-0402.sql";
const ROLLBACK = "supabase/producao/rollback/0402_rollback.sql";
const SINAL = "public.marcar_conta_teste(p_autor uuid, p_perfil uuid, p_marcar boolean)";
const ler = (p: string) => {
  assert.ok(existsSync(p), `falta ${p}`);
  return readFileSync(p, "utf8");
};
const semComentarios = (t: string) => t.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n").trim();
function funcao(arquivo = MIG) {
  const sql = semComentarios(ler(arquivo));
  const i = sql.indexOf(`create or replace function ${SINAL}`);
  assert.ok(i >= 0, "achei a função marcar_conta_teste");
  const abre = sql.indexOf("$f$", i);
  const fecha = sql.indexOf("$f$", abre + 3);
  return { sql, cabeca: sql.slice(i, abre), corpo: sql.slice(abre + 3, fecha) };
}

test("só o servidor executa", () => {
  const { sql, cabeca } = funcao();
  assert.match(cabeca, /returns bigint/);
  assert.match(cabeca, /security definer set search_path = public/);
  assert.match(sql, /revoke all on function public\.marcar_conta_teste\(uuid, uuid, boolean\) from public, anon, authenticated;/);
  assert.match(sql, /grant execute on function public\.marcar_conta_teste\(uuid, uuid, boolean\) to service_role;/);
});

test("trava o perfil; já no estado pedido, nada muda", () => {
  const { corpo } = funcao();
  assert.match(corpo, /if p_marcar is null then\s+raise exception/);
  assert.match(corpo, /from public\.profiles pr\s+where pr\.id = p_perfil\s+for update;/);
  assert.match(corpo, /if not found then\s+raise exception 'conta não encontrada' using errcode = 'P0002';/);
  assert.match(corpo, /if coalesce\(r\.is_teste, false\) = p_marcar then\s+return null;\s+end if;/);
});

test("o registo antes da mudança, com a acção certa e o nome da conta", () => {
  const { corpo } = funcao();
  const registo = corpo.search(/public\.registar_acao_equipe\(\s*p_autor,\s*case when p_marcar then 'conta_marcada_teste' else 'conta_desmarcada_teste' end,\s*'conta',\s*p_perfil::text,\s*left\(coalesce\(nullif\(btrim\(r\.full_name\), ''\), 'Conta sem nome'\), 160\),\s*null\)/);
  const muda = corpo.indexOf("update public.profiles");
  assert.ok(registo >= 0, "chama o registo");
  assert.ok(muda > registo, "o registo vem antes da mudança");
  assert.match(corpo.slice(muda), /set is_teste = p_marcar\s+where id = p_perfil;/);
  assert.match(corpo, /return v_registo;/);
});

test("o aplicar leva a migração tal e qual; o rollback tira a função e deixa o registo", () => {
  const a = ler(APLICAR);
  assert.match(a, /^begin;$/m);
  assert.match(a, /^commit;$/m);
  assert.equal(funcao(APLICAR).corpo, funcao().corpo, "o mesmo corpo da migração");
  assert.match(a, /select '20261212000402', '0402_conta_teste_central'\s+where not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261212000402'\);/);
  const r = ler(ROLLBACK);
  assert.match(r, /drop function if exists public\.marcar_conta_teste\(uuid, uuid, boolean\);/);
  assert.match(r, /delete from supabase_migrations\.schema_migrations where version = '20261212000402';/);
  assert.doesNotMatch(semComentarios(r), /registo_acoes_equipe/, "o registo não se apaga");
});
