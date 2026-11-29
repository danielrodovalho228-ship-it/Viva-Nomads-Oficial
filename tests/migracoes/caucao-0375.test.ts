/*
  Roda: node --test tests/migracoes/caucao-0375.test.ts
  0375 (E1261 PR 4; lote 36, 3; lote 37; lote 38, 1 e 5): o aceite fora dos limites deixa a proposta sem efeito; as três
  funções da disputa recusam com 22023 um valor que não seja em centavos; o aceite responde sem_efeito separado de
  ja_respondida. Só LÊ o texto: a prova que afirma o comportamento é a EXECUTADA (spec t1820).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const sql = (s: string) => s.replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();
const ler = (p: string) => (existsSync(p) ? sql(readFileSync(p, "utf8")) : "");
const MIG = ler("supabase/migrations/0375_caucao_aceite_e_centavos_e1261.sql");
const APLICAR = ler("supabase/producao/aplicar-0375.sql");
const ROLLBACK = ler("supabase/producao/rollback/0375_rollback.sql");
const corpo = (s: string, nome: string) => {
  const i = s.indexOf(`create or replace function public.${nome}(`);
  assert.ok(i >= 0, `${nome} existe`);
  return s.slice(i, s.indexOf("$f$;", i) + 4);
};

test("0375: as três funções, security definer, search_path fixo, só o serviço, na migração e no aplicar", () => {
  for (const [nome, s] of Object.entries({ "migração": MIG, "aplicar-0375": APLICAR })) {
    assert.ok(s, `${nome} existe`);
    for (const [f, a] of [["propor_acordo_caucao", "uuid, text, uuid, numeric, timestamptz, uuid"], ["aceitar_acordo_caucao", "uuid, uuid, text, uuid, timestamptz"], ["registrar_resultado_caucao", "uuid, text, numeric, text, text, uuid, timestamptz"]] as const) {
      assert.match(corpo(s, f), /returns jsonb language plpgsql security definer set search_path = public as \$f\$/, `${nome}: ${f}`);
      assert.ok(s.includes(`revoke all on function public.${f}(${a}) from public, anon, authenticated;`), `${nome}: ${f} fora do público`);
      assert.ok(s.includes(`grant execute on function public.${f}(${a}) to service_role;`), `${nome}: ${f} para o serviço`);
    }
  }
});

test("0375: os centavos (lote 37) — a proposta e o resultado recusam com 22023 o valor que não é em centavos", () => {
  for (const s of [MIG, APLICAR]) {
    for (const f of ["propor_acordo_caucao", "registrar_resultado_caucao"]) assert.match(corpo(s, f), /if p_valor <> round\(p_valor, 2\) then raise exception '[^']*' using errcode = '22023'; end if;/, f);
  }
});

test("0375: o aceite — sem_efeito separado de ja_respondida; fora dos limites, a proposta fica sem efeito, com o piso e a caução", () => {
  for (const s of [MIG, APLICAR]) {
    const a = corpo(s, "aceitar_acordo_caucao");
    assert.match(a, /if v_proposta\.status = 'sem_efeito' then return jsonb_build_object\('ok', false, 'motivo', 'sem_efeito'\); end if;/);
    assert.match(a, /if v_proposta\.status <> 'aberta' then return jsonb_build_object\('ok', false, 'motivo', 'ja_respondida'\); end if;/);
    assert.match(a, /update public\.caucao_propostas_acordo set status = 'sem_efeito', respondida_em = p_agora where id = v_proposta\.id;/);
    assert.match(a, /'motivo', 'fora_dos_limites', 'valor', v_proposta\.valor, 'piso', v_lim\.piso, 'caucao', v_lim\.caucao/);
  }
});

test("aplicar-0375: transação curta e registo com o nome; o rollback repõe as funções da 0374 e tira o registo", () => {
  assert.match(APLICAR, /^begin; set local lock_timeout = '5s';[\s\S]*commit;$/);
  assert.match(APLICAR, /insert into supabase_migrations\.schema_migrations \(version, name\) select '20261129000375', '0375_caucao_aceite_e_centavos_e1261' where not exists/);
  assert.match(ROLLBACK, /^begin; set local lock_timeout = '5s';[\s\S]*commit;$/);
  assert.ok(ROLLBACK.includes("delete from supabase_migrations.schema_migrations where version = '20261129000375';"));
  const de0374 = ler("supabase/migrations/0374_caucao_disputa_e1261.sql");
  for (const f of ["propor_acordo_caucao", "aceitar_acordo_caucao", "registrar_resultado_caucao"]) assert.equal(corpo(ROLLBACK, f), corpo(de0374, f), `o rollback repõe ${f} da 0374, letra a letra`);
});
