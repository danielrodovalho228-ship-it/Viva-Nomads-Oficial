// ORDEM-DUET-2252, frente 1: exceção nomeada na t119 para a grade dos Cenários do simulador (E1361, decisão do Daniel
// de 07/12: "a conta em 3 cenários"). Estreita como a da pílula do mapa na t69: só /dashboard/simulador, só a lista
// direta da secção sim-cenarios, só com os 3 cartões nomeados, e só a 3 colunas. Tudo o resto segue a regra par.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const T119 = readFileSync(new URL("../../../tests/e2e/specs/t119-painel-capas.spec.ts", import.meta.url), "utf8");
const PRED = T119.match(/const ehGradeDosCenarios = \(el: HTMLElement\) =>([\s\S]*?);\n/)?.[1] ?? "";

test("a exceção cita a decisão do Daniel no E1361 e a ordem", () => {
  assert.match(T119, /Exceção nomeada \(ORDEM-DUET-2252\): E1361, decisão do Daniel \(07\/12\)/);
});

test("a exceção só vale na página /dashboard/simulador de facto mostrada (o roi-imovel redireciona para lá)", () => {
  assert.match(T119, /const paginaAtual = location\.pathname;/);
  assert.match(PRED, /paginaAtual === "\/dashboard\/simulador"/);
});

test("só a lista filha direta da secção sim-cenarios, com exatamente 3 cartões sim-cenario", () => {
  assert.match(PRED, /el\.tagName === "UL"/);
  assert.match(PRED, /el\.parentElement\?\.dataset\.testid === "sim-cenarios"/);
  assert.match(PRED, /el\.children\.length === 3/);
  assert.match(PRED, /\[\.\.\.el\.children\]\.every\(\(c\) => c\.matches\('li\[data-testid="sim-cenario"\]'\)\)/);
});

test("os 3 cartões nomeados, nesta ordem: Conservador, Realista, Otimista", () => {
  assert.match(PRED, /\.join\("\|"\) === "Conservador\|Realista\|Otimista"/);
});

test("a exceção só isenta 3 colunas; qualquer outra grade ímpar segue reprovada", () => {
  assert.match(T119, /\.filter\(\(g\) => g\.cols > 1 && g\.cols % 2 === 1 && !\(g\.cenarios && g\.cols === 3\)\)/);
});

test("a exceção é medida: a 1440 no simulador a grade dos cenários aparece isenta, uma vez", () => {
  assert.match(T119, /if \(pagina === "\/dashboard\/simulador" && largura === 1440\) expect\(isentas, [^)]*\)\.toBe\(1\);/);
  assert.match(T119, /else expect\(isentas, [^)]*\)\.toBe\(0\);/);
});
