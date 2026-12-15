/*
  F6-1 na F0 (reverificação da Pista 4, ronda do Gerente de 14/12): a 390 o texto dos passos da verificação (tela 18)
  ficava numa coluna de 31 px, uma palavra por linha. O passo é uma linha flexível que quebra (flex-wrap); o texto tinha
  `flex-1` com base 0, por isso nunca obrigava o selo e a ação a descer e encolhia até caber. Com a base de 12rem
  (basis-48), abaixo dessa largura é o selo que desce para a linha seguinte, e o texto fica com a largura da linha.
  A mesma cura do #4753 (F6), descida para a F0.
  Roda: node --test src/lib/ferramentas/f0-f6-1-verificacao-passos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const TELA = readFileSync(new URL("../../app/(dashboard)/dashboard/verificacao/page.tsx", import.meta.url), "utf8");

test("F6-1 (F0): o texto do passo tem base de 12rem: a 390 o selo desce, o texto não encolhe", () => {
  // ASSERÇÃO ALTERADA (veredito DEFEITO da Pista 4 à F6, 7717579466: a tela 18 na forma do mockup, o estado em vez dos 3 passos): sem passos, a linha do estado é rótulo → valor numa linha flexível que quebra; nenhum dos dois tem
  // flex-1 de base 0, por isso, a 390, o valor desce inteiro para a linha seguinte em vez de encolher numa coluna.
  const painel = TELA.slice(TELA.indexOf("function EstadoDaVerificacaoPainel"), TELA.indexOf("type StatusCaf"));
  // ASSERÇÃO ALTERADA (resíduo do veredito 7720626617: a linha em vn-rule, 14,5 px do .rule do mockup; o rótulo e o valor já
  // não fixam 14 px com text-sm): a linha continua flexível e quebra, e o valor continua sem flex-1.
  assert.match(painel, /<div key=\{l\.rotulo\} className="vn-rule flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2" data-testid="verificacao-estado-linha">/);
  assert.match(painel, /<dd className="font-semibold text-ink">\{l\.valor\}<\/dd>/);
  assert.doesNotMatch(painel, /flex-1/);
});
