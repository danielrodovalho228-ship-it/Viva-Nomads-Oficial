/*
  Central da equipe, fatia 2a (mockup central-equipe-sequencia-completa, tela 4 "Fale com a Viva"): marcar a conversa de
  atendimento como resolvida passa pelo registo de acções (0396), na mesma transação.
   - resolver_atendimento(autor, chamado, detalhe): só o servidor executa; trava o chamado; um chamado já resolvido ou
     encerrado fica como está (nada no registo, nenhum evento) e a função devolve null;
   - escreve "atendimento_resolvido" no registo ANTES de mudar o chamado, com o rótulo "Chamado VN-… · assunto";
   - grava o mesmo que o código gravava: estado resolvido, resolvido_em, atualizado_em e o evento de estado (de onde sai);
   - só lê a tabela dos chamados: as conversas entre moradores e proprietários nunca entram;
   - o aplicar leva a migração tal e qual; o rollback tira a função (o registo fica).
  Roda: node --test tests/migracoes/atendimento-resolver-0400.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const MIG = "supabase/migrations/0400_resolver_atendimento_central.sql";
const APLICAR = "supabase/producao/aplicar-0400.sql";
const ROLLBACK = "supabase/producao/rollback/0400_rollback.sql";
const SINAL = "public.resolver_atendimento(p_autor uuid, p_chamado uuid, p_detalhe text)";
const ler = (p: string) => {
  assert.ok(existsSync(p), `falta ${p}`);
  return readFileSync(p, "utf8");
};
const semComentarios = (t: string) => t.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n").trim();
function funcao(arquivo = MIG) {
  const sql = semComentarios(ler(arquivo));
  const i = sql.indexOf(`create or replace function ${SINAL}`);
  assert.ok(i >= 0, "achei a função resolver_atendimento");
  const abre = sql.indexOf("$f$", i);
  const fecha = sql.indexOf("$f$", abre + 3);
  return { sql, cabeca: sql.slice(i, abre), corpo: sql.slice(abre + 3, fecha) };
}

test("só o servidor executa", () => {
  const { sql, cabeca } = funcao();
  assert.match(cabeca, /returns bigint/);
  assert.match(cabeca, /security definer set search_path = public/);
  assert.match(sql, /revoke all on function public\.resolver_atendimento\(uuid, uuid, text\) from public, anon, authenticated;/);
  assert.match(sql, /grant execute on function public\.resolver_atendimento\(uuid, uuid, text\) to service_role;/);
});

test("trava o chamado; já resolvido ou encerrado fica como está; só a tabela dos chamados", () => {
  const { corpo } = funcao();
  assert.match(corpo, /from public\.chamados c\s+where c\.id = p_chamado\s+for update;/);
  assert.match(corpo, /if not found then\s+raise exception 'chamado não encontrado' using errcode = 'P0002';/);
  assert.match(corpo, /if r\.status in \('resolvido', 'encerrado'\) then\s+return null;\s+end if;/);
  assert.doesNotMatch(corpo, /\b(conversations|messages|conversas|mensagens)\b/, "as conversas privadas nunca entram");
});

test("o registo antes da mudança; o mesmo que o código gravava, e o evento de onde sai", () => {
  const { corpo } = funcao();
  const registo = corpo.search(/public\.registar_acao_equipe\(\s*p_autor,\s*'atendimento_resolvido',\s*'atendimento',\s*p_chamado::text,\s*left\('Chamado ' \|\| r\.numero_publico \|\| ' · ' \|\| coalesce\(nullif\(btrim\(r\.assunto\), ''\), 'sem assunto'\), 160\),\s*null\)/);
  const muda = corpo.indexOf("update public.chamados");
  const evento = corpo.indexOf("insert into public.chamado_eventos");
  assert.ok(registo >= 0, "chama o registo com atendimento_resolvido");
  assert.ok(muda > registo, "o registo vem antes da mudança");
  assert.ok(evento > muda, "o evento vem com a mudança");
  assert.match(corpo.slice(muda, evento), /set status = 'resolvido',\s*resolvido_em = now\(\),\s*atualizado_em = now\(\)\s*where id = p_chamado;/);
  assert.match(corpo.slice(evento), /\(chamado_id, ator_tipo, ator_id, acao, de, para, detalhe\)\s*values \(p_chamado, 'admin', p_autor, 'status', r\.status, 'resolvido', p_detalhe\);/);
  assert.match(corpo, /return v_registo;/);
});

test("o aplicar leva a migração tal e qual, na transação, com a versão; o rollback tira a função e deixa o registo", () => {
  const a = ler(APLICAR);
  assert.match(a, /^begin;$/m);
  assert.match(a, /^commit;$/m);
  assert.equal(funcao(APLICAR).corpo, funcao().corpo, "o mesmo corpo da migração");
  assert.match(a, /select '20261212000400', '0400_resolver_atendimento_central'\s+where not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261212000400'\);/);
  const r = ler(ROLLBACK);
  assert.match(r, /drop function if exists public\.resolver_atendimento\(uuid, uuid, text\);/);
  assert.match(r, /delete from supabase_migrations\.schema_migrations where version = '20261212000400';/);
  assert.doesNotMatch(semComentarios(r), /registo_acoes_equipe/, "o registo não se apaga");
});
