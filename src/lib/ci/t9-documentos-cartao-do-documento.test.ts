/*
  E2E das prévias (Gerente, 14/12): o T-DOC (tests/e2e/specs/t9-documentos.spec.ts) procurava o cartão por
  `section, [class*='rounded']` com um botão "Aprovar" e pegava o PRIMEIRO. Na fila de /admin/documentos o primeiro
  é o cartão da matrícula (matricula-card), um registo pendente sem checklist, cujo "Aprovar" (matricula-aprovar)
  está sempre ativo: `toBeDisabled` falhava nas duas tentativas.

  A regra: os portões só se exercem no cartão do documento (data-testid="doc-card"), que é o que tem o checklist
  de conferência, e num cuja aprovação não está bloqueada pelo servidor (aprovar-bloqueado). O cartão da recusa
  também é o do documento.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SPEC = readFileSync("tests/e2e/specs/t9-documentos.spec.ts", "utf8");
const portoes = (() => {
  const i = SPEC.indexOf('test("checklist habilita o Aprovar');
  assert.ok(i > 0, "o T-DOC tem o teste dos portões");
  return SPEC.slice(i);
})();

test("D1 o cartão dos portões é o do documento (doc-card), nunca o primeiro elemento arredondado com um Aprovar", () => {
  assert.match(portoes, /const primeiroCard = page\s*\.getByTestId\("doc-card"\)/);
  assert.doesNotMatch(portoes, /"section, \[class\*='rounded'\]"/, "o selector genérico apanhava o cartão da matrícula");
});

test("D2 deixa de fora o cartão cuja aprovação o servidor bloqueia (o Aprovar fica travado por outro motivo)", () => {
  assert.match(portoes, /hasNot: page\.getByTestId\("aprovar-bloqueado"\)/);
});

test("D3 o cartão da recusa também é o do documento", () => {
  assert.match(portoes, /const cartaoRecusa = page\s*\.getByTestId\("doc-card"\)/);
});

test("D4 parte do checklist vazio (a pré-conferência pode trazer itens marcados) antes de exigir o Aprovar travado", () => {
  const desmarca = portoes.indexOf(".uncheck()");
  const travado = portoes.indexOf("await expect(aprovar).toBeDisabled()");
  assert.ok(desmarca > 0 && travado > desmarca, "desmarca antes da primeira verificação do Aprovar");
});

test("D5 (Pista 3) exige o checklist no cartão antes dos portões: sem itens, os laços não fazem nada e o teste mentia", () => {
  const exige = portoes.search(/expect\(n,[^)]*\)\.toBeGreaterThan\(0\)/);
  const desmarca = portoes.indexOf(".uncheck()");
  assert.ok(exige > 0 && exige < desmarca, "o T-DOC exige n > 0 antes de desmarcar e de conferir o Aprovar");
});
