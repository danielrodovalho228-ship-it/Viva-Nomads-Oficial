/*
  0423 (§39(3)): os itens do desconto da devolução na máquina da E1248. Cadeado da migração e do aplicar; o comportamento
  provou-se no banco do laboratório (a saída está no PR): desconto sem item, item da entrada, item sem foto, soma errada,
  item repetido e integral com item recusados; o registro válido grava o acerto e os itens; update e delete recusados.
  Roda: node --test tests/migracoes/caucao-acerto-itens-0423.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const mig = ler("supabase/migrations/0423_caucao_acerto_itens_e1248.sql");
const apl = ler("supabase/producao/aplicar-0423.sql");
const rb = ler("supabase/producao/rollback/0423_rollback.sql");
const corpo = (s: string) => s.slice(s.indexOf("-- 1. Os itens"), s.indexOf("to service_role;") + "to service_role;".length);

test("o aplicar é o corpo da migração, entre begin e commit, e regista-se uma vez", () => {
  assert.equal(corpo(apl), corpo(mig));
  assert.match(apl, /^begin;$/m);
  assert.match(apl, /^commit;$/m);
  assert.match(apl, /select '20261219000423', '0423_caucao_acerto_itens_e1248'\nwhere not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261219000423'\);/);
});

test("idempotente sem NOTICE: nada de \"if not exists\" nem \"drop … if exists\" que avise na segunda volta", () => {
  const c = corpo(mig);
  assert.doesNotMatch(c, /create table if not exists|create index if not exists|drop policy if exists|drop trigger if exists/);
  assert.match(c, /if to_regclass\('public\.caucao_acerto_itens'\) is null then/);
});

test("a tabela: item da vistoria obrigatório, valor positivo, um item por acerto, só leitura às partes, imutável", () => {
  const c = corpo(mig);
  assert.match(c, /item_id uuid not null references public\.conferencia_itens \(id\) on delete cascade/);
  assert.match(c, /valor numeric\(12, 2\) not null check \(valor > 0\)/);
  assert.match(c, /unique \(acerto_id, item_id\)/);
  assert.match(c, /revoke all on public\.caucao_acerto_itens from anon, authenticated;\ngrant select on public\.caucao_acerto_itens to authenticated;/);
  assert.match(c, /using \(public\.pode_ver_contrato\(contrato_id\)\)/);
  assert.match(c, /before update or delete on public\.caucao_acerto_itens/);
  assert.match(c, /if tg_op in \('UPDATE', 'DELETE'\) and pg_trigger_depth\(\) = 1 then/);
});

test("a função: as recusas, a gravação junta e só o service_role a chama", () => {
  const c = corpo(mig);
  assert.match(c, /if p_itens is null or jsonb_typeof\(p_itens\) <> 'array' or jsonb_array_length\(p_itens\) = 0 then\n\s+raise exception 'Desconto sem item da vistoria de saída\.'/);
  assert.match(c, /join public\.conferencia_itens i on i\.id = x\.item_id and i\.conferencia_id = v_conf and i\.foto_path is not null;/);
  assert.match(c, /where f\.contrato_id = p_contrato and f\.tipo = 'saida'/);
  assert.match(c, /if v_soma <> round\(p_caucao \* 100\) - round\(p_valor \* 100\) then/);
  assert.match(c, /if v_n <> v_distintos then/);
  assert.match(c, /if v_minimo is null or v_minimo <= 0 then/);
  assert.match(c, /values \(p_contrato, 'desconto', p_caucao, p_valor, p_data, p_meio, 'aguardando_confirmacao', p_registrado_por\)/);
  assert.match(c, /revoke all on function public\.registrar_devolucao_com_itens_e1248\(uuid, numeric, numeric, date, text, uuid, jsonb\) from public, anon, authenticated;/);
  assert.match(c, /grant execute on function public\.registrar_devolucao_com_itens_e1248\(uuid, numeric, numeric, date, text, uuid, jsonb\) to service_role;/);
});

test("o rollback tira a função, a tabela, a trava e o registo", () => {
  for (const r of [
    /drop function if exists public\.registrar_devolucao_com_itens_e1248\(uuid, numeric, numeric, date, text, uuid, jsonb\);/,
    /drop table if exists public\.caucao_acerto_itens;/,
    /drop function if exists public\.caucao_acerto_itens_imutavel\(\);/,
    /delete from supabase_migrations\.schema_migrations where version = '20261219000423';/,
  ])
    assert.match(rb, r);
});
