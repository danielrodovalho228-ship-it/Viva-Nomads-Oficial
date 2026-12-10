/* Roda: node --test src/lib/dv-buscar-fotos-cartao.test.ts — D-V: o cartão da /buscar põe poucas fotos na página (t249).
   Asserção alterada (E1358 reaberto, 09/12): o carrossel (foto visível + a próxima, até 5) saiu do cartão por decisão do
   Daniel; o mosaico põe no máximo 3 fotos na página e nenhuma além disso — a mesma economia de downloads. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const card = readFileSync(join("src", "components/property-card.tsx"), "utf8");

test("cartão da busca: no máximo 3 fotos na página (o mosaico), sem fotos escondidas além delas", () => {
  assert.match(card, /const n = Math\.min\(fotos\.length, 3\);/);
  assert.match(card, /fotos\.slice\(1, 3\)/);
  assert.doesNotMatch(card, /data-foto-depois|MAX_FOTOS_CARTAO/);
});
