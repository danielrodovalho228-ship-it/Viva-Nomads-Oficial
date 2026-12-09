/*
  E1358 (PR #4468) — lab-critico de ac0547c16 (09/12): t2350 a 390/768/1280 com "grade desalinhada ou cartões fora do
  tamanho uniforme": "alturas 263/129px na mesma linha; larguras 232/114px na mesma linha: <div.grid[cartao-mosaico]>".
  Causa: a regra GRADE da varredura (fixture varredura-pagina.ts) lia o mosaico de 3 fotos do cartão (1 foto grande
  col-span-2 row-span-2 + 2 pequenas) como uma fila de cartões. O mosaico é desigual de propósito.
  Cura na ferramenta de prova: uma grade em que algum item ocupa mais de uma coluna ou linha (span) é um mosaico, não
  uma fila de cartões iguais. Sem nome de componente: qualquer grade de cartões sem span continua medida.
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

test("GRADE: grade com item em span (mosaico de fotos) não é fila de cartões", () => {
  assert.match(blocoGrade, /const mosaico = filhos\.some\(/);
  assert.match(blocoGrade, /gridColumnStart[^]*gridColumnEnd[^]*gridRowStart[^]*gridRowEnd/);
  assert.match(blocoGrade, /\/span \(\[2-9\]\|\\d\{2,\}\)\//);
  assert.match(blocoGrade, /if \(mosaico\) continue;/);
  // O desvio vem depois da triagem de cartões e antes da medida.
  assert.ok(blocoGrade.indexOf("if (mosaico) continue;") > blocoGrade.indexOf("if (!filhos.every(cartao)"));
  assert.ok(blocoGrade.indexOf("if (mosaico) continue;") < blocoGrade.indexOf("const rs = filhos.map(caixa)"));
  assert.doesNotMatch(blocoGrade, /cartao-mosaico/, "sem exceção por nome");
});

test("altura livre e t2350 aceitam start, flex-start e flow-start", () => {
  assert.match(blocoGrade, /const alturaLivre = \/\^\(start\|flex-start\|flow-start\)\$\/\.test\(cs\.alignItems\);/);
  assert.match(spec, /toMatch\(\/\^\(start\|flex-start\|flow-start\)\$\/\)/);
});
