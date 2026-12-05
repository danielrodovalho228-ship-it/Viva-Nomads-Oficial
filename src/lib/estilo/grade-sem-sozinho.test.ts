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
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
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

/* Reforço da trava (mordida da Pista 3, Q4 e Q5). */

test("Q4: o desempate fica preso — perto da preferida, empate a maior; sem divisão exata, a última linha mais cheia", () => {
  // Tablet, 8 cartões: 2 e 4 enchem as linhas e estão a 1 da preferida (3) — o empate vai para a MAIOR: 4.
  assert.equal(colunasSemSozinho(8, COLUNAS_TABLET), 4);
  // Tablet, 10 cartões: 2 e 5 enchem; 2 está mais perto de 3 do que 5 — 2.
  assert.equal(colunasSemSozinho(10, COLUNAS_TABLET), 2);
  // Computador, 14 cartões: nenhuma divisão exata; 5 deixa a última linha com 4 de 5 (0,8), 6 com 2 de 6 e 4 com 2 de 4
  // — ganha a linha mais cheia (5), mesmo com o 6 mais perto da preferida.
  assert.equal(colunasSemSozinho(14, COLUNAS_COMPUTADOR), 5);
  // Computador, 7 cartões (decisão do Gerente): 4 + 3 — a linha mais cheia ganha ao 5 + 2.
  assert.equal(colunasSemSozinho(7, COLUNAS_COMPUTADOR), 4);
});

test("Q4: a tabela de colunas de 1 a 24 cartões fica presa (tablet e computador)", () => {
  const tablet = [3, 3, 3, 4, 5, 3, 4, 4, 3, 2, 4, 3, 5, 2, 3, 4, 3, 3, 5, 4, 3, 2, 4, 3];
  const computador = [6, 6, 6, 6, 6, 6, 4, 4, 5, 5, 6, 6, 5, 5, 5, 4, 6, 6, 5, 5, 6, 6, 6, 6];
  assert.deepEqual(Array.from({ length: 24 }, (_, i) => colunasSemSozinho(i + 1, COLUNAS_TABLET)), tablet);
  assert.deepEqual(Array.from({ length: 24 }, (_, i) => colunasSemSozinho(i + 1, COLUNAS_COMPUTADOR)), computador);
});

test("Q5: as classes geradas ficam presas — o formato exato, literais na fonte e uma para cada opção de colunas", () => {
  const fonte = readFileSync(new URL("./grade-sem-sozinho.ts", import.meta.url), "utf8");
  for (let n = 1; n <= 59; n++) {
    const t = colunasSemSozinho(n, COLUNAS_TABLET);
    const c = colunasSemSozinho(n, COLUNAS_COMPUTADOR);
    assert.equal(classesDaGrade(n), `sm:grid-cols-${t} lg:grid-cols-${c}`, `n=${n}`);
  }
  for (const t of COLUNAS_TABLET.colunas) assert.ok(fonte.includes(`"sm:grid-cols-${t}"`), `falta o literal sm:grid-cols-${t}`);
  for (const c of COLUNAS_COMPUTADOR.colunas) assert.ok(fonte.includes(`"lg:grid-cols-${c}"`), `falta o literal lg:grid-cols-${c}`);
  assert.deepEqual([...COLUNAS_COMPUTADOR.colunas], [4, 5, 6], "o computador vai até 6 colunas (decisão do Gerente)");
});

test("Q5 (reforço): a função das classes USA os mapas literais; nenhuma coluna da grelha montada por modelo de texto", () => {
  const fonte = fonteSemComentarios(readFileSync(new URL("./grade-sem-sozinho.ts", import.meta.url), "utf8"));
  // Nenhum "grid-cols-${…}" (nem com outro prefixo) na fonte: o Tailwind só gera as classes escritas por inteiro.
  assert.doesNotMatch(fonte, /grid-cols-\$\{/);
  assert.doesNotMatch(fonte, /["'`]grid-cols-["'`]\s*\+|\+\s*["'`]grid-cols/);
  // O corpo de classesDaGrade lê os dois mapas pelo número de colunas.
  const i = fonte.indexOf("export function classesDaGrade(");
  assert.ok(i >= 0, "falta classesDaGrade");
  const corpo = fonte.slice(fonte.indexOf("{", i) + 1, fonte.indexOf("\n}", i));
  assert.match(corpo, /\bSM\[colunasSemSozinho\(n, COLUNAS_TABLET\)\]/);
  assert.match(corpo, /\bLG\[colunasSemSozinho\(n, COLUNAS_COMPUTADOR\)\]/);
  // Os mapas são literais: cada valor escrito por inteiro.
  assert.match(fonte, /const SM: Record<number, string> = \{ 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-4", 5: "sm:grid-cols-5" \};/);
  assert.match(fonte, /const LG: Record<number, string> = \{ 4: "lg:grid-cols-4", 5: "lg:grid-cols-5", 6: "lg:grid-cols-6" \};/);
});
