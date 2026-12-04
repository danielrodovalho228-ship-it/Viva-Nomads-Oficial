/*
  Item 5 da auditoria anti-"cara de IA" (Gerente, 04/12): a faixa das categorias de parceiros (faixa-categorias.tsx)
  punha as categorias numa grelha fixa de 3 colunas (tablet) e 6 (computador). Com 7 categorias, o 7.º cartão ficava
  sozinho na segunda linha. Regra: nenhum cartão sozinho numa linha, a qualquer largura, com qualquer número de
  categorias. O número de colunas sai de uma função pura; no celular a faixa rola para o lado (uma linha só).
  Roda: node --test src/lib/estilo/grade-sem-sozinho.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { colunasSemSozinho, classesDaGrade, COLUNAS_TABLET, COLUNAS_COMPUTADOR } from "./grade-sem-sozinho.ts";

const sozinho = (n: number, c: number) => n > c && n % c === 1;

test("de 1 a 59 cartões, nenhuma linha fica com um cartão sozinho, no tablet nem no computador", () => {
  for (let n = 1; n <= 59; n++) {
    for (const opcoes of [COLUNAS_TABLET, COLUNAS_COMPUTADOR]) {
      const c = colunasSemSozinho(n, opcoes);
      assert.ok(opcoes.colunas.includes(c), `n=${n}: ${c} fora das opções`);
      assert.ok(!sozinho(n, c), `n=${n}: ${c} colunas deixam 1 sozinho`);
    }
  }
});

test("6 categorias: 3 no tablet (2 linhas cheias) e 6 no computador (1 linha); 7 categorias: 4 + 3 no tablet e no computador (decisão do Gerente, 04/12: não 7 espremidas numa linha)", () => {
  assert.equal(colunasSemSozinho(6, COLUNAS_TABLET), 3);
  assert.equal(colunasSemSozinho(6, COLUNAS_COMPUTADOR), 6);
  assert.equal(colunasSemSozinho(7, COLUNAS_TABLET), 4);
  assert.equal(colunasSemSozinho(7, COLUNAS_COMPUTADOR), 4);
});

test("as classes são estáticas (o Tailwind encontra-as) e a faixa usa-as em vez das colunas fixas", () => {
  assert.equal(classesDaGrade(7), "sm:grid-cols-4 lg:grid-cols-4");
  assert.equal(classesDaGrade(6), "sm:grid-cols-3 lg:grid-cols-6");
  const faixa = readFileSync(new URL("../../components/parceiros/faixa-categorias.tsx", import.meta.url), "utf8");
  assert.match(faixa, /classesDaGrade\(lista\.length\)/);
  assert.doesNotMatch(faixa, /sm:grid-cols-3|lg:grid-cols-6/);
  // No celular continua a faixa que rola para o lado (uma linha só: nenhum cartão sozinho).
  assert.match(faixa, /flex snap-x gap-3 overflow-x-auto/);
});
