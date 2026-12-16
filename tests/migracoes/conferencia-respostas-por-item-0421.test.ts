/*
  Roda: node --test tests/migracoes/conferencia-respostas-por-item-0421.test.ts
  0421 (check-in, tela 5; decisão do coordenador de 15/12, (A)): as respostas por item da vistoria e a marca de regime.
  Só LÊ o texto: o complemento barato. A prova que afirma o comportamento é a EXECUTADA num banco descartável
  (tests/e2e/fixtures/prova-0421.ts, spec T2500).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const sql = (s: string) => s.replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();
const ler = (p: string) => (existsSync(p) ? sql(readFileSync(p, "utf8")) : "");
const MIG = ler("supabase/migrations/0421_conferencia_respostas_por_item.sql");
const APLICAR = ler("supabase/producao/aplicar-0421.sql");
const ROLLBACK = ler("supabase/producao/rollback/0421_rollback.sql");
const CORPO = (s: string) => s.replace(/^begin; set local lock_timeout = '5s'; /, "").replace(/ insert into supabase_migrations[\s\S]*$/, "");

test("0421: a marca de regime — as de antes ficam na Opção B; a coluna não aceita outro valor", () => {
  assert.match(MIG, /alter table public\.conferencias add column if not exists regime text not null default 'opcao_b';/);
  assert.match(MIG, /check \(regime in \('opcao_b', 'item_a_item'\)\)/);
  assert.doesNotMatch(MIG, /update public\.conferencias/i, "nenhuma conferência de antes muda de regime");
  assert.match(MIG, /create or replace function public\.conferencias_regime_imutavel\(\)/);
  assert.match(MIG, /create trigger conferencias_regime_imutavel before update of regime on public\.conferencias/);
});

test("0421: a tabela das respostas por item — item, parte, decisão, motivo, foto, hora; uma por item", () => {
  for (const c of [
    /item_id uuid not null references public\.conferencia_itens \(id\) on delete cascade/,
    /parte text not null check \(parte in \('proprietario', 'inquilino'\)\)/,
    /decisao text not null check \(decisao in \('confere', 'contesta'\)\)/,
    /motivo text check \(motivo is null or length\(motivo\) <= 1000\)/,
    /foto_path text check \(foto_path is null or foto_path ~ '\^\[0-9a-zA-Z-\]\+\/\[0-9a-zA-Z\._-\]\+\$'\)/,
    /decidido_em timestamptz not null default now\(\)/,
    /unique \(item_id\)/,
  ])
    assert.match(MIG, c);
});

test("0421: as partes só leem (RLS); toda escrita passa pelo servidor e pela regra do banco", () => {
  assert.match(MIG, /alter table public\.conferencia_item_respostas enable row level security;/);
  assert.match(MIG, /revoke all on public\.conferencia_item_respostas from anon, authenticated;/);
  assert.match(MIG, /grant select on public\.conferencia_item_respostas to authenticated;/);
  assert.doesNotMatch(MIG, /grant (insert|update|delete|all)[^;]*conferencia_item_respostas to authenticated/);
  assert.match(MIG, /create trigger conferencia_item_respostas_regra before insert or update or delete on public\.conferencia_item_respostas/);
  assert.match(MIG, /create trigger conferencia_item_respostas_fechada before insert or update or delete on public\.conferencia_item_respostas for each row execute function public\.conferencia_fechada_trava\(\)/);
  assert.match(MIG, /create trigger conferencia_itens_respondido before update or delete on public\.conferencia_itens/);
});

test("0421: não refaz função nenhuma que já existe (as travas de antes ficam como estão)", () => {
  for (const f of ["conferencia_itens_trava", "conferencia_fechada_trava", "conferencias_fechamento_imutavel", "conferencia_respostas_imutavel", "fechar_conferencia"])
    assert.doesNotMatch(MIG, new RegExp(`create or replace function public\\.${f}\\(`), f);
});

test("aplicar-0421: o mesmo corpo da migração, numa transação curta, com o registo", () => {
  assert.match(APLICAR, /^begin; set local lock_timeout = '5s';[\s\S]*commit;$/);
  assert.equal(CORPO(APLICAR), MIG.replace(/ insert into[\s\S]*$/, ""));
  assert.match(APLICAR, /insert into supabase_migrations\.schema_migrations \(version, name\) select '20261215000421', '0421_conferencia_respostas_por_item' where not exists/);
});

test("rollback da 0421: tira a tabela, os gatilhos, as funções, a coluna e o registo", () => {
  assert.match(ROLLBACK, /^begin;[\s\S]*commit;$/);
  for (const c of [
    /drop table if exists public\.conferencia_item_respostas;/,
    /drop trigger if exists conferencia_itens_respondido on public\.conferencia_itens;/,
    /drop trigger if exists conferencias_regime_imutavel on public\.conferencias;/,
    /drop function if exists public\.conferencia_item_respostas_regra\(\);/,
    /drop function if exists public\.conferencia_itens_respondido_trava\(\);/,
    /drop function if exists public\.conferencias_regime_imutavel\(\);/,
    /alter table public\.conferencias drop column if exists regime;/,
    /delete from supabase_migrations\.schema_migrations where version = '20261215000421';/,
  ])
    assert.match(ROLLBACK, c);
});
