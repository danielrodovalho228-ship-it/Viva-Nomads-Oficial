/*
  E2E da prévia (ORDEM-DUET-2007, ponto 1): com o seed corrigido, a suíte da prévia correu até ao fim e a limpeza do
  T-RASC (o afterAll de tests/e2e/specs/t8-rascunho.spec.ts) rebentou por tempo (45 s) nas duas tentativas: depois de
  confirmar a exclusão, o laço esperava 600 ms e voltava a pegar o PRIMEIRO botão "Excluir o rascunho" — o do mesmo
  rascunho, ainda a ser apagado (o botão fica desativado enquanto `excluindo === p.id`). O clique ficava à espera de um
  botão que só voltava ao DOM já como o do rascunho seguinte, e o gancho gastava o orçamento inteiro.

  A regra da limpeza: só pega um botão ATIVO; depois de confirmar, espera o cartão daquele rascunho (data-excluir-id)
  sair da lista antes do próximo; e o gancho tem o seu próprio orçamento de tempo, dito no código.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SPEC = readFileSync("tests/e2e/specs/t8-rascunho.spec.ts", "utf8");
const limpeza = (() => {
  const i = SPEC.indexOf("test.afterAll(");
  assert.ok(i > 0, "o T-RASC tem a limpeza no afterAll");
  return SPEC.slice(i);
})();

test("L1 a limpeza só pega um botão de excluir ATIVO (nunca o do rascunho que ainda está a ser apagado)", () => {
  assert.match(limpeza, /\[data-testid="excluir-rascunho"\]:not\(\[disabled\]\)/);
  assert.doesNotMatch(limpeza, /getByRole\("button", \{ name: \/\^Excluir o rascunho \/ \}\)\.first\(\)/);
});

test("L2 depois de confirmar, espera o cartão daquele rascunho sair (pelo data-excluir-id) antes do próximo", () => {
  assert.match(limpeza, /getAttribute\("data-excluir-id"\)/);
  assert.match(limpeza, /\[data-excluir-id="\$\{id\}"\]`\)\)\.toHaveCount\(0, \{ timeout: \d+_000 \}\)/);
  assert.doesNotMatch(limpeza, /waitForTimeout\(600\)/, "sem a espera fixa que não espera nada");
});

test("L3 o gancho tem o seu orçamento de tempo, dito no código (não o de 45 s por omissão)", () => {
  assert.match(limpeza, /test\.afterAll\(async \(\{ browser \}, testInfo\) => \{\s*(?:\/\/[^\n]*\n\s*)*testInfo\.setTimeout\((\d+)_000\);/);
  const s = Number(limpeza.match(/testInfo\.setTimeout\((\d+)_000\)/)![1]);
  assert.ok(s >= 120, `orçamento de ${s} s`);
});
