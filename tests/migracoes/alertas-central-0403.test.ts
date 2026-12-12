/*
  Central da equipe, fatia 4a (mockup central-equipe-sequencia-completa, tela 8 "Saúde e alertas"): "Quando um alerta
  abre, ele fica aqui e no Início da Central até alguém o fechar com a resolução escrita."
   - alertas_central: um alerta por origem (a mesma falha não abre dois); só o admin lê; ninguém da sessão escreve;
   - abrir_alerta_central(origem, tipo, titulo, detalhe): só o servidor; a origem repetida devolve null;
   - fechar_alerta_central(autor, alerta, resolucao): só o servidor; trava o alerta aberto; escreve "alerta_fechado" no
     registo de acções (0396 exige o motivo) ANTES de fechar, e a resolução fica no alerta;
   - o aplicar leva a migração tal e qual; o rollback tira as funções e a tabela (o registo fica).
  Roda: node --test tests/migracoes/alertas-central-0403.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const MIG = "supabase/migrations/0403_alertas_central.sql";
const APLICAR = "supabase/producao/aplicar-0403.sql";
const ROLLBACK = "supabase/producao/rollback/0403_rollback.sql";
const ler = (p: string) => {
  assert.ok(existsSync(p), `falta ${p}`);
  return readFileSync(p, "utf8");
};
const semComentarios = (t: string) => t.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n").trim();
function funcao(sinal: string, arquivo = MIG) {
  const sql = semComentarios(ler(arquivo));
  const i = sql.indexOf(`create or replace function ${sinal}`);
  assert.ok(i >= 0, `achei ${sinal}`);
  const abre = sql.indexOf("$f$", i);
  const fecha = sql.indexOf("$f$", abre + 3);
  return { sql, cabeca: sql.slice(i, abre), corpo: sql.slice(abre + 3, fecha) };
}
const ABRIR = "public.abrir_alerta_central(p_origem text, p_tipo text, p_titulo text, p_detalhe text)";
const FECHAR = "public.fechar_alerta_central(p_autor uuid, p_alerta bigint, p_resolucao text)";

test("a tabela: um alerta por origem; a resolução escrita para fechar; só o admin lê", () => {
  const sql = semComentarios(ler(MIG));
  assert.match(sql, /create table if not exists public\.alertas_central \(/);
  assert.match(sql, /origem text not null unique check \(char_length\(origem\) between 1 and 200\)/);
  assert.match(sql, /tipo text not null check \(tipo in \('backup_copia'\)\)/);
  assert.match(sql, /titulo text not null check \(char_length\(titulo\) between 1 and 160\)/);
  assert.match(sql, /fechado_por uuid references public\.profiles\(id\) on delete set null/);
  assert.match(sql, /resolucao text check \(resolucao is null or char_length\(btrim\(resolucao\)\) between 3 and 500\)/);
  assert.match(sql, /constraint alertas_central_fecho_com_resolucao check \(\(fechado_em is null\) = \(resolucao is null\)\)/);
  assert.match(sql, /alter table public\.alertas_central enable row level security;/);
  assert.match(sql, /revoke all on public\.alertas_central from public, anon, authenticated;/);
  assert.match(sql, /grant select on public\.alertas_central to authenticated;/);
  assert.match(sql, /create policy alertas_central_admin_le on public\.alertas_central for select to authenticated\s+using \(public\.is_admin\(\)\);/);
  assert.doesNotMatch(sql, /grant (insert|update|delete|all) on public\.alertas_central to authenticated/);
});

test("abrir: só o servidor; a origem repetida não abre outro", () => {
  const { sql, cabeca, corpo } = funcao(ABRIR);
  assert.match(cabeca, /returns bigint/);
  assert.match(cabeca, /security definer set search_path = public/);
  assert.match(corpo, /insert into public\.alertas_central \(origem, tipo, titulo, detalhe\)\s+values \(p_origem, p_tipo, left\(p_titulo, 160\), left\(p_detalhe, 300\)\)\s+on conflict \(origem\) do nothing\s+returning id into v_id;/);
  assert.match(corpo, /return v_id;/);
  assert.match(sql, /revoke all on function public\.abrir_alerta_central\(text, text, text, text\) from public, anon, authenticated;/);
  assert.match(sql, /grant execute on function public\.abrir_alerta_central\(text, text, text, text\) to service_role;/);
});

test("fechar: só o servidor; trava o alerta aberto; o registo com a resolução antes de fechar", () => {
  const { sql, cabeca, corpo } = funcao(FECHAR);
  assert.match(cabeca, /returns bigint/);
  assert.match(cabeca, /security definer set search_path = public/);
  assert.match(corpo, /from public\.alertas_central a\s+where a\.id = p_alerta and a\.fechado_em is null\s+for update;/);
  assert.match(corpo, /if not found then\s+raise exception 'o alerta já foi fechado' using errcode = 'P0002';/);
  const registo = corpo.search(/public\.registar_acao_equipe\(\s*p_autor,\s*'alerta_fechado',\s*'alerta',\s*p_alerta::text,\s*r\.titulo,\s*p_resolucao\)/);
  const fecha = corpo.indexOf("update public.alertas_central");
  assert.ok(registo >= 0, "chama o registo com a resolução como motivo");
  assert.ok(fecha > registo, "o registo vem antes de fechar");
  assert.match(corpo.slice(fecha), /set fechado_em = now\(\),\s+fechado_por = p_autor,\s+resolucao = btrim\(p_resolucao\)\s+where id = p_alerta;/);
  assert.match(corpo, /return v_registo;/);
  assert.match(sql, /revoke all on function public\.fechar_alerta_central\(uuid, bigint, text\) from public, anon, authenticated;/);
  assert.match(sql, /grant execute on function public\.fechar_alerta_central\(uuid, bigint, text\) to service_role;/);
});

test("o aplicar leva a migração tal e qual; o rollback tira as funções e a tabela e deixa o registo", () => {
  const a = ler(APLICAR);
  assert.match(a, /^begin;$/m);
  assert.match(a, /^commit;$/m);
  assert.equal(funcao(ABRIR, APLICAR).corpo, funcao(ABRIR).corpo);
  assert.equal(funcao(FECHAR, APLICAR).corpo, funcao(FECHAR).corpo);
  assert.match(a, /select '20261212000403', '0403_alertas_central'\s+where not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261212000403'\);/);
  const r = ler(ROLLBACK);
  assert.match(r, /drop function if exists public\.fechar_alerta_central\(uuid, bigint, text\);/);
  assert.match(r, /drop function if exists public\.abrir_alerta_central\(text, text, text, text\);/);
  assert.match(r, /drop table if exists public\.alertas_central;/);
  assert.match(r, /delete from supabase_migrations\.schema_migrations where version = '20261212000403';/);
  assert.doesNotMatch(semComentarios(r), /registo_acoes_equipe/, "o registo não se apaga");
});
