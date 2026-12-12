/*
  Pista 3 (#4593): o aplicar-0395 é a migração 0395, letra a letra no que conta. A trava do autor lia só a migração; um
  aplicar com a restrição afrouxada (check (true)) passava, e é o aplicar que corre em produção.
  Roda: node --test tests/migracoes/limpeza-preparo-0395-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const semComentarios = (t: string) => t.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n").trim();

test("o aplicar-0395 contém o corpo da migração 0395, entre begin e commit", () => {
  const mig = semComentarios(readFileSync("supabase/migrations/0395_limpeza_preparo_no_aceite.sql", "utf8"));
  const ap = readFileSync("supabase/producao/aplicar-0395.sql", "utf8");
  assert.ok(ap.includes(mig), "o aplicar tem de levar a migração tal e qual");
  assert.match(ap, /check \(limpeza_preparo is null or limpeza_preparo >= 0\)/);
  assert.match(ap, /^begin;/m);
  assert.match(ap.trim(), /commit;$/);
});
