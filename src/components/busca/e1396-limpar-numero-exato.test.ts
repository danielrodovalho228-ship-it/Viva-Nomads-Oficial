/*
  E1396 (prova ao vivo do Gerente no E1390, 10/12): o "Limpar" de cada secção da barra de Quartos e banheiros limpa
  também a SUA caixa "Número exato" (Quartos → numeroExato; Banheiros → exatoBanheiros), e só a caixa marcada já liga o
  "Limpar". A prova de comportamento é a t2374 (E2E); esta trava prende a fonte.
  Roda: node --test src/components/busca/e1396-limpar-numero-exato.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

const F = fonteSemComentarios(readFileSync(new URL("./folha-quartos.tsx", import.meta.url), "utf8"));

test("E1396-1: Limpar de Quartos zera studio, quartos E o Número exato de Quartos", () => {
  assert.match(F, /const limparQuartos = \(\) => muda\(\{ studioOnly: false, minBedrooms: 0, numeroExato: false \}\);/);
  assert.match(F, /onLimpar=\{limpar \? limparQuartos : undefined\}/);
});

test("E1396-2: Limpar de Banheiros zera banheiros E o Número exato de Banheiros (e não o de Quartos)", () => {
  assert.match(F, /const limparBanheiros = \(\) => muda\(\{ minBathrooms: 0, exatoBanheiros: false \}\);/);
  assert.match(F, /onLimpar=\{limpar \? limparBanheiros : undefined\}/);
});

test("E1396-3: só a caixa Número exato marcada já é algo a limpar (o Limpar liga)", () => {
  assert.match(F, /algoEscolhido=\{!!r\.studioOnly \|\| !!r\.minBedrooms \|\| exato\}/);
  assert.match(F, /algoEscolhido=\{!!r\.minBathrooms \|\| exatoB\}/);
});
