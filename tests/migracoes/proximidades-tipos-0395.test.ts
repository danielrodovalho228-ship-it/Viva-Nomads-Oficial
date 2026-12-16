/*
  E1434: os tipos novos do "O que há perto" (padaria, restaurante, café, salão, banco, terminal, parque, cinema) têm de
  caber na restrição property_proximities_tipo_chk (0238). Sem a 0395, gravar um restaurante achado no cadastro dá
  23514 no banco: o lab-crítico do #4591 apanhou-o na t2440, hoje t2456 (renumerada para não colidir com a t2440 do #4602 nem com a t2442 do #4615).
  A lista da restrição é a de TIPOS_LUGAR (osm.ts), nem mais nem menos; o aplicar leva a migração tal e qual; o rollback
  repõe a lista da 0238.
  Roda: node --test tests/migracoes/proximidades-tipos-0395.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { TIPOS_LUGAR } from "../../src/lib/proximidades/osm.ts";

const MIG = "supabase/migrations/0395_proximidades_tipos_e1434.sql";
const APLICAR = "supabase/producao/aplicar-0395.sql";
const ROLLBACK = "supabase/producao/rollback/0395_rollback.sql";
const semComentarios = (t: string) => t.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n").trim();
const ler = (p: string) => {
  assert.ok(existsSync(p), `falta ${p}`);
  return readFileSync(p, "utf8");
};
const listaDaRestricao = (sql: string) => {
  const m = sql.match(/property_proximities_tipo_chk\s+check\s*\(\s*tipo is null or tipo in \(([^)]*)\)\s*\)/);
  assert.ok(m, "a restrição property_proximities_tipo_chk com a lista de tipos");
  return m[1].split(",").map((s) => s.trim().replace(/^'|'$/g, ""));
};

test("a 0395 refaz a restrição com exatamente os tipos de TIPOS_LUGAR", () => {
  const sql = ler(MIG);
  assert.match(sql, /drop constraint if exists property_proximities_tipo_chk/);
  assert.deepEqual([...listaDaRestricao(sql)].sort(), TIPOS_LUGAR.map((t) => t.tipo).sort());
});

test("o aplicar-0395 leva a migração tal e qual, entre begin e commit, e regista a versão", () => {
  const ap = ler(APLICAR);
  assert.ok(ap.includes(semComentarios(ler(MIG))), "o aplicar tem de levar a migração tal e qual");
  assert.match(ap, /^begin;/m);
  assert.match(ap.trim(), /commit;$/);
  assert.match(ap, /'20261212000395', '0395_proximidades_tipos_e1434'/);
});

test("o rollback repõe a lista da 0238", () => {
  const rb = ler(ROLLBACK);
  const da0238 = listaDaRestricao(readFileSync("supabase/migrations/0238_proximidades_curadoria.sql", "utf8"));
  assert.deepEqual(listaDaRestricao(rb), da0238);
  assert.match(rb, /delete from supabase_migrations\.schema_migrations where version = '20261212000395'/);
});

// Pista 3 (#4591, G5): o rollback inteiro, linha a linha. Sem o passo que tira o tipo dos lugares gravados com um tipo
// novo, repor a lista da 0238 falha (23514) e o rollback não corre; o passo tem de vir antes da restrição.
test("G5: o rollback inteiro — limpa os tipos novos ANTES de repor a lista da 0238, e nada mais", () => {
  const rb = semComentarios(ler(ROLLBACK));
  const L0238 = listaDaRestricao(readFileSync("supabase/migrations/0238_proximidades_curadoria.sql", "utf8")).map((t) => `'${t}'`).join(", ");
  const esperado = [
    "begin;",
    "set local lock_timeout = '5s';",
    "update public.property_proximities set tipo = null",
    `  where tipo is not null and tipo not in (${L0238});`,
    "alter table public.property_proximities drop constraint if exists property_proximities_tipo_chk;",
    "alter table public.property_proximities add constraint property_proximities_tipo_chk",
    `  check (tipo is null or tipo in (${L0238}));`,
    "delete from supabase_migrations.schema_migrations where version = '20261212000395';",
    "commit;",
  ].join("\n");
  assert.equal(rb, esperado);
});
