/*
  ORDEM-DUET-2249 (diagnóstico ORDEM-DUET-2248): o teste 7 da t71 alinha com o E1358.
  O desenho aprovado (E1358, 07/12, 00185eb28: "o cartão não estica à altura da fila") deixou de igualar as alturas
  dos cartões da /buscar: a grade é items-start e o cartão tem a altura do próprio conteúdo (selo de exemplo, "Livre a
  partir de", chips). O teste 7 passa a exigir a MESMA LARGURA e a MESMA FOTO em todos os cartões e deixa a altura variar.
  Esta trava lê a spec: a força das asserções de largura e de foto fica; a de altura sai; o nome diz a regra nova.
  Roda: node --test src/lib/ci/t71-cartoes-e1358.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SPEC = readFileSync(new URL("../../../tests/e2e/specs/t71-busca-topo.spec.ts", import.meta.url), "utf8");
const ini = SPEC.indexOf("test(`7. cards da grade");
const T7 = ini >= 0 ? SPEC.slice(ini, SPEC.indexOf("\n    });", ini)) : "";
/** O comentário logo acima do teste 7 (as 3 linhas "// ..."): é onde a decisão é citada. */
const ACIMA = ini >= 0 ? SPEC.slice(0, ini).split("\n").slice(-4).join("\n") : "";

test("o teste 7 existe e o nome diz a regra do E1358 (mesma largura e mesma foto; altura do conteúdo)", () => {
  assert.ok(T7, "o teste 7 existe");
  assert.match(T7, /^test\(`7\. cards da grade com a mesma largura e a mesma foto a \$\{largura\}px \(E1358: a altura é do conteúdo\)`/);
});

test("largura do cartão, largura da foto e altura da foto: exatamente um valor cada (a força fica)", () => {
  for (const k of ["w", "iw", "ih"]) assert.match(T7, new RegExp(`expect\\(unicos\\("${k}"\\)[^\\n]*\\.toBe\\(1\\);`), k);
});

test("a altura do cartão não é cobrada (o E1358 deixou-a variar)", () => {
  assert.doesNotMatch(T7, /unicos\("h"/);
  assert.doesNotMatch(T7, /"h"|\bc\.h\b|\.h\)|alturas/, "nenhuma cobrança da altura do cartão, nem por outro caminho");
  assert.doesNotMatch(T7, /"w" \| "h"/, "o tipo da chave já não aceita h");
});

test("o teste 7 continua a medir os 12 primeiros cartões nas 4 larguras e exige pelo menos 3", () => {
  assert.match(T7, /els\.slice\(0, 12\)/);
  assert.match(T7, /toBeGreaterThanOrEqual\(3\)/);
  assert.match(SPEC, /for \(const \[largura, altura\] of \[\[1440, 900\], \[1280, 800\], \[1024, 800\], \[390, 844\]\] as const\)/);
  assert.match(ACIMA, /ASSERÇÃO ALTERADA \(ORDEM-DUET-2249\)[\s\S]*decisão do E1358/, "o teste cita a decisão logo acima dele");
});
