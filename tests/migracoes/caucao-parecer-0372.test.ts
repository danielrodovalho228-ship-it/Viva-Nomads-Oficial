/*
  Roda: node --test tests/migracoes/caucao-parecer-0372.test.ts
  0372 (E1261 PR 1, ESPEC-E1261 v11, secções 4.1 e 8; PRONTIDAO-E1261-PR1-v4, secção 3): as sete peças do parecer do dono e
  dos itens do desconto —
   - conferencias.aviso_foto_em: a marca do aviso da foto (o regime dos itens lê-a);
   - caucao_desconto_itens.item_saida_id e item_entrada_id: o item da conferência de saída de que o desconto parte, e o da
     conferência de entrada de onde vem a foto de entrada;
   - caucao_prazos.aviso_saida_em, lembrete_parecer_em e aviso_parecer_em: o aviso 1, o lembrete do parecer e o aviso 5 (o
     relógio dos 5 dias conta dele), cada um uma vez só;
   - a regra do formato dos três caminhos do item, no molde da 0371: nunca um endereço de fora.
  Só LÊ o texto: o complemento barato. A prova que afirma o comportamento é a EXECUTADA (spec t1813).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const sql = (s: string) => s.replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();
const ler = (p: string) => (existsSync(p) ? sql(readFileSync(p, "utf8")) : "");
const MIG = ler("supabase/migrations/0372_caucao_parecer_e1261.sql");
const APLICAR = ler("supabase/producao/aplicar-0372.sql");
const ROLLBACK = ler("supabase/producao/rollback/0372_rollback.sql");
const COLUNAS: [string, string][] = [
  ["conferencias", "aviso_foto_em"],
  ["caucao_desconto_itens", "item_saida_id"],
  ["caucao_desconto_itens", "item_entrada_id"],
  ["caucao_prazos", "aviso_saida_em"],
  ["caucao_prazos", "lembrete_parecer_em"],
  ["caucao_prazos", "aviso_parecer_em"],
];
const REGRA = "caucao_desconto_itens_caminhos_chk";

test("0372: as seis colunas e a regra dos caminhos, idempotentes, sem default e sem tocar em linha nenhuma, na migração e no aplicar", () => {
  for (const [nome, s] of Object.entries({ "migração": MIG, "aplicar-0372": APLICAR })) {
    assert.ok(s, `${nome} existe`);
    for (const [t, c] of COLUNAS) assert.match(s, new RegExp(`alter table public\\.${t} [^;]*add column if not exists ${c} `), `${nome}: ${t}.${c}`);
    assert.match(s, /add column if not exists item_saida_id uuid references public\.conferencia_itens \(id\)/, `${nome}: o item de saída liga à conferência`);
    assert.match(s, /add column if not exists item_entrada_id uuid references public\.conferencia_itens \(id\)/, `${nome}: o item de entrada liga à conferência`);
    assert.ok(s.includes(REGRA), `${nome}: a regra ${REGRA}`);
    assert.ok(s.includes("foto_entrada_path ~ '^[0-9a-zA-Z-]+/[0-9a-zA-Z._-]+$'"), `${nome}: a foto de entrada no formato da conferência`);
    assert.ok(s.includes("foto_saida_path ~ '^[0-9a-zA-Z-]+/[0-9a-zA-Z._-]+$'"), `${nome}: a foto de saída no formato da conferência`);
    assert.ok(s.includes("comprovante_path ~ '^[0-9a-zA-Z-]+/[0-9a-zA-Z_-]+\\.(pdf|jpg|png|webp)$'"), `${nome}: o comprovante no formato da 0371`);
    assert.doesNotMatch(s, /\bdefault\b|update public\.|delete from public\.|create policy|drop policy|grant /i, `${nome}: sem default, sem mexer nas linhas nem no acesso`);
  }
});

test("aplicar-0372: transação curta e registo com o nome", () => {
  assert.match(APLICAR, /^begin; set local lock_timeout = '5s';[\s\S]*commit;$/);
  assert.match(APLICAR, /insert into supabase_migrations\.schema_migrations \(version, name\) select '20261128000372', '0372_caucao_parecer_e1261' where not exists/);
});

test("rollback da 0372: com dados nas colunas novas levanta erro antes de mudar; senão tira a regra, as colunas e o registo", () => {
  assert.match(ROLLBACK, /^begin; set local lock_timeout = '5s';[\s\S]*commit;$/);
  const erro = ROLLBACK.indexOf("raise exception");
  assert.ok(erro > 0, "levanta erro quando há dados");
  assert.ok(ROLLBACK.indexOf(`drop constraint if exists ${REGRA}`) > erro, "tira a regra, depois da conferência");
  for (const [, c] of COLUNAS) assert.ok(ROLLBACK.indexOf(`drop column if exists ${c}`) > erro, `tira a coluna ${c}`);
  for (const [, c] of COLUNAS) assert.ok(ROLLBACK.slice(0, erro).includes(c), `confere os dados de ${c} antes`);
  assert.ok(ROLLBACK.indexOf("delete from supabase_migrations.schema_migrations where version = '20261128000372';") > erro);
});
