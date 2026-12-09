/*
  E1358 (PR #4468) — lab-critico de ac0547c16 (09/12): t2350 a 390/768/1280 com "grade desalinhada ou cartões fora do
  tamanho uniforme": "alturas 263/129px na mesma linha; larguras 232/114px na mesma linha: <div.grid[cartao-mosaico]>".
  Causa: a regra GRADE da varredura (fixture varredura-pagina.ts) lia o mosaico de 3 fotos do cartão (1 foto grande
  col-span-2 row-span-2 + 2 pequenas) como uma fila de cartões. O mosaico é desigual de propósito.
  Cura na ferramenta de prova (Pista 3, CURA-4468-mosaico-nao-e-grade, 09/12): cartão é foto E texto. As células do
  mosaico são só foto, por isso o mosaico não é grade de cartões; qualquer grade de cartões, com ou sem span, é medida.
  (A primeira cura, "grade com span = mosaico", saiu: deixava escapar uma grade de cartões partida.)
  À parte: o Chromium 158 devolve "flow-start" para align-items: flex-start (nome novo da especificação); a altura livre
  e o t2350 aceitam os três nomes.
  Roda: node --test tests/laboratorio/e1358-grade-mosaico.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const fixture = readFileSync("tests/e2e/fixtures/varredura-pagina.ts", "utf8");
const blocoGrade = fixture.slice(fixture.indexOf("// GRADE:"), fixture.indexOf("return { estouro, foto, texto, grade }"));
const spec = readFileSync("tests/e2e/specs/t2350-e1358-cartao-busca.spec.ts", "utf8");

// Pista 3 (veredito de 09/12, CURA-4468-mosaico-nao-e-grade): o desvio "grade com span = mosaico" deixava escapar uma
// grade de cartões partida (basta um cartão em span para a grade inteira deixar de ser medida). Asserção alterada: o
// desvio sai; o mosaico deixa de ser lido como grade porque as suas células são só foto — cartão = foto E texto.
test("GRADE: cartão é foto E texto; o mosaico (células só de foto) não entra, a grade de cartões com span entra", () => {
  assert.match(blocoGrade, /const temTexto = \(c: Element\) => \(\(c as HTMLElement\)\.innerText \?\? c\.textContent \?\? ""\)\.trim\(\)\.length > 0;/);
  assert.match(blocoGrade, /const cartao = \(c: Element\) => temTexto\(c\) && \(!!c\.querySelector\("img"\) \|\|/);
  assert.doesNotMatch(blocoGrade, /const mosaico =|if \(mosaico\) continue;|gridColumnStart|span \(/, "sem desvio por span");
  assert.ok(blocoGrade.indexOf("if (!filhos.every(cartao)") < blocoGrade.indexOf("const rs = filhos.map(caixa)"));
  assert.doesNotMatch(blocoGrade, /cartao-mosaico/, "sem exceção por nome");
});

test("altura livre e t2350 aceitam start, flex-start e flow-start", () => {
  assert.match(blocoGrade, /const alturaLivre = \/\^\(start\|flex-start\|flow-start\)\$\/\.test\(cs\.alignItems\);/);
  assert.match(spec, /toMatch\(\/\^\(start\|flex-start\|flow-start\)\$\/\)/);
});
