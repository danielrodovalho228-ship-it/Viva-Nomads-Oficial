/*
  Central da equipe, fatia 2c (mockup central-equipe-sequencia-completa, tela 10 "Credenciamento"): a decisão do
  credenciamento passa pelo registo de acções (0396), na mesma transação.
   - decidir_credenciamento(autor, credenciamento, de, para, motivo, parceiro, critério): só o servidor executa; trava a
     linha no estado de onde se decide (outra decisão no meio → erro, nada muda);
   - aprovar para teste e ativar escrevem "credenciamento_aprovado"; descredenciar (inclui recusar o pedido) escreve
     "credenciamento_recusado", que o registo só aceita com o motivo;
   - escreve no registo ANTES de mudar o credenciamento; grava estado, motivo, quem, quando, o parceiro e o critério; a
     ativação depois do teste marca ativado_em;
   - o aplicar leva a migração tal e qual; o rollback tira a função (o registo fica).
  Roda: node --test tests/migracoes/credenciamento-decisao-0399.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const MIG = "supabase/migrations/0399_decisao_credenciamento_central.sql";
const APLICAR = "supabase/producao/aplicar-0399.sql";
const ROLLBACK = "supabase/producao/rollback/0399_rollback.sql";
const SINAL = "public.decidir_credenciamento(p_autor uuid, p_id uuid, p_de text, p_para text, p_motivo text, p_parceiro uuid, p_criterio text)";
const ler = (p: string) => {
  assert.ok(existsSync(p), `falta ${p}`);
  return readFileSync(p, "utf8");
};
const semComentarios = (t: string) => t.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n").trim();
function funcao() {
  const sql = semComentarios(ler(MIG));
  const i = sql.indexOf(`create or replace function ${SINAL}`);
  assert.ok(i >= 0, "achei a função decidir_credenciamento");
  const abre = sql.indexOf("$f$", i);
  const fecha = sql.indexOf("$f$", abre + 3);
  return { sql, cabeca: sql.slice(i, abre), corpo: sql.slice(abre + 3, fecha) };
}

test("só o servidor executa", () => {
  const { sql, cabeca } = funcao();
  assert.match(cabeca, /returns bigint/);
  assert.match(cabeca, /security definer set search_path = public/);
  assert.match(sql, /revoke all on function public\.decidir_credenciamento\(uuid, uuid, text, text, text, uuid, text\) from public, anon, authenticated;/);
  assert.match(sql, /grant execute on function public\.decidir_credenciamento\(uuid, uuid, text, text, text, uuid, text\) to service_role;/);
});

test("trava a linha no estado de onde se decide; só as decisões da Central", () => {
  const { corpo } = funcao();
  assert.match(corpo, /if p_para is null or p_para not in \('em_teste', 'ativo', 'descredenciado'\) then\s+raise exception/);
  assert.match(corpo, /from public\.avaliadores_credenciamento c\s+left join public\.profiles pr on pr\.id = c\.user_id\s+where c\.id = p_id and c\.status = p_de\s+for update of c;/);
  assert.match(corpo, /if not found then\s+raise exception 'o credenciamento já mudou de situação' using errcode = 'P0002';/);
  assert.match(corpo, /left\(coalesce\(nullif\(btrim\(pr\.full_name\), ''\), c\.numero_credenciado\) \|\| ', ' \|\| c\.cidade, 160\) as rotulo/);
});

test("o registo antes da mudança, com a acção certa; os campos da decisão", () => {
  const { corpo } = funcao();
  // Pista 3 (#4632, F4): o motivo vai ao registo ao descredenciar. Sem ele o registo (0396, motivo_chk) recusa
  // credenciamento_recusado e descredenciar falha sempre. F11: o rótulo é "Nome, Cidade" (ou o número, sem nome).
  const registo = corpo.search(/public\.registar_acao_equipe\(\s*p_autor,\s*case when p_para = 'descredenciado' then 'credenciamento_recusado' else 'credenciamento_aprovado' end,\s*'credenciamento',\s*p_id::text,\s*r\.rotulo,\s*case when p_para = 'descredenciado' then p_motivo else null end\);/);
  const muda = corpo.indexOf("update public.avaliadores_credenciamento");
  assert.ok(registo >= 0, "chama o registo com a acção do credenciamento");
  assert.ok(muda > registo, "o registo vem antes da mudança");
  const upd = corpo.slice(muda);
  assert.match(upd, /set status = p_para,/);
  assert.match(upd, /motivo = nullif\(btrim\(p_motivo\), ''\),/);
  assert.match(upd, /decidido_por = p_autor,/);
  assert.match(upd, /decidido_em = now\(\),/);
  assert.match(upd, /parceiro_id = coalesce\(p_parceiro, parceiro_id\),/);
  assert.match(upd, /criterio_descredenciamento = coalesce\(p_criterio, criterio_descredenciamento\),/);
  assert.match(upd, /ativado_em = case when p_de = 'em_teste' and p_para = 'ativo' then now\(\) else ativado_em end/);
  assert.match(upd, /where id = p_id;/);
});

test("aplicar leva a migração e marca a versão; o rollback tira a função", () => {
  const mig = semComentarios(ler(MIG));
  const aplicar = ler(APLICAR);
  assert.ok(aplicar.includes(mig), "o aplicar contém a migração tal e qual");
  assert.match(aplicar, /select '20261212000399', '0399_decisao_credenciamento_central'\s+where not exists/);
  const rb = semComentarios(ler(ROLLBACK));
  assert.match(rb, /drop function if exists public\.decidir_credenciamento\(uuid, uuid, text, text, text, uuid, text\);/);
  assert.match(rb, /delete from supabase_migrations\.schema_migrations where version = '20261212000399';/);
});
