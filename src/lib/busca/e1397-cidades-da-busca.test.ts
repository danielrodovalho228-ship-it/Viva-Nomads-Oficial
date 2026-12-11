/*
  E1397 — a cidade na entrada da busca (puro). Roda: node --test src/lib/busca/e1397-cidades-da-busca.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { localDaBusca, rotuloDaCidade, sugestoesDeCidade } from "./cidades-da-busca.ts";

test("a sugestão é a cidade com a UF, sem acento nem maiúscula a exigir; bairro não vira sugestão", () => {
  for (const q of ["u", "Ub", "uber", "UBERLANDIA", "Uberlândia, M"]) assert.deepEqual(sugestoesDeCidade(q), ["Uberlândia, MG"], q);
  for (const q of ["", "  ", "Centro", "Santa Mônica", "São Paulo"]) assert.deepEqual(sugestoesDeCidade(q), [], q);
});

test("o rótulo da barra leva a UF; a /buscar recebe o nome", () => {
  assert.equal(rotuloDaCidade("Uberlândia"), "Uberlândia, MG");
  assert.equal(rotuloDaCidade("uberlandia"), "Uberlândia, MG");
  assert.equal(rotuloDaCidade("Uberlândia, MG"), "Uberlândia, MG");
  assert.equal(rotuloDaCidade("Centro"), "Centro");
  assert.equal(rotuloDaCidade("  "), null);
  assert.equal(localDaBusca("Uberlândia, MG"), "Uberlândia");
  assert.equal(localDaBusca(" Centro "), "Centro");
});
