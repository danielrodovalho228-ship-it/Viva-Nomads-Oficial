/*
  Central da equipe, fatia 1c: a migração 0398 faz a decisão do documento passar pelo registo de acções.
   - decidir_documento(autor, qualificação, aprovado, motivo): só o servidor executa (security definer, revogada de
     public/anon/authenticated); escreve no registo ANTES de mudar o documento, na mesma transação (se o registo recusa —
     autor que não é admin, recusa sem motivo —, o documento não muda);
   - decide todas as linhas "em análise" do mesmo documento (mesmo dono, mesmo arquivo, mesmo imóvel), como o código fazia;
     ninguém decide o próprio documento; nada mudou → erro (e o registo volta atrás com a transação);
   - grava os mesmos campos que montarDecisaoDocumento: estado, motivo (só na recusa), quando e quem;
   - o aplicar leva a migração tal e qual; o rollback tira a função (o registo fica).
  Roda: node --test tests/migracoes/documento-decisao-0398.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const MIG = "supabase/migrations/0398_decisao_documento_central.sql";
const APLICAR = "supabase/producao/aplicar-0398.sql";
const ROLLBACK = "supabase/producao/rollback/0398_rollback.sql";
const ler = (p: string) => {
  assert.ok(existsSync(p), `falta ${p}`);
  return readFileSync(p, "utf8");
};
const semComentarios = (t: string) => t.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n").trim();
const SINAL = "public.decidir_documento(p_autor uuid, p_qual uuid, p_aprovado boolean, p_motivo text)";

function funcao() {
  const sql = semComentarios(ler(MIG));
  const i = sql.indexOf(`create or replace function ${SINAL}`);
  assert.ok(i >= 0, "achei a função decidir_documento");
  const abre = sql.indexOf("$f$", i);
  const fecha = sql.indexOf("$f$", abre + 3);
  return { sql, cabeca: sql.slice(i, abre), corpo: sql.slice(abre + 3, fecha) };
}

test("só o servidor executa", () => {
  const { sql, cabeca } = funcao();
  assert.match(cabeca, /returns bigint/);
  assert.match(cabeca, /security definer set search_path = public/);
  assert.match(sql, /revoke all on function public\.decidir_documento\(uuid, uuid, boolean, text\) from public, anon, authenticated;/);
  assert.match(sql, /grant execute on function public\.decidir_documento\(uuid, uuid, boolean, text\) to service_role;/);
});

test("lê o documento na fila, recusa o do próprio autor e escreve no registo antes de mudar o documento", () => {
  const { corpo } = funcao();
  assert.match(corpo, /from public\.qualification_checklists\s+where id = p_qual and document_status = 'pending'\s+for update;/);
  assert.match(corpo, /if r\.owner_id = p_autor then\s+raise exception 'Ninguém revisa o próprio documento' using errcode = '42501';/);
  const registo = corpo.search(/public\.registar_acao_equipe\(\s*p_autor,\s*case when p_aprovado then 'documento_aprovado' else 'documento_recusado' end,\s*'documento',\s*p_qual::text,/);
  const muda = corpo.indexOf("update public.qualification_checklists");
  assert.ok(registo >= 0, "chama o registo com a acção do documento");
  assert.ok(muda > registo, "o registo vem antes da mudança do documento");
  assert.match(corpo, /case when p_aprovado then null else p_motivo end\)/, "o motivo vai ao registo só na recusa");
});

test("decide todas as linhas em análise do mesmo documento, com os campos de montarDecisaoDocumento", () => {
  const { corpo } = funcao();
  const upd = corpo.slice(corpo.indexOf("update public.qualification_checklists"));
  assert.match(upd, /document_status = case when p_aprovado then 'approved' else 'rejected' end/);
  assert.match(upd, /document_review_reason = case when p_aprovado then null else btrim\(p_motivo\) end/);
  assert.match(upd, /document_reviewed_at = now\(\)/);
  assert.match(upd, /document_reviewed_by = p_autor/);
  assert.match(upd, /where owner_id = r\.owner_id\s+and document_path = r\.document_path\s+and document_status = 'pending'\s+and owner_id <> p_autor\s+and property_id is not distinct from r\.property_id;/);
  assert.match(corpo, /get diagnostics v_linhas = row_count;\s+if v_linhas = 0 then\s+raise exception/);
});

test("aplicar leva a migração e marca a versão; o rollback tira a função", () => {
  const mig = semComentarios(ler(MIG));
  const aplicar = ler(APLICAR);
  assert.ok(aplicar.includes(mig), "o aplicar contém a migração tal e qual");
  assert.match(aplicar, /select '20261212000398', '0398_decisao_documento_central'\s+where not exists/);
  const rb = semComentarios(ler(ROLLBACK));
  assert.match(rb, /drop function if exists public\.decidir_documento\(uuid, uuid, boolean, text\);/);
  assert.match(rb, /delete from supabase_migrations\.schema_migrations where version = '20261212000398';/);
});
