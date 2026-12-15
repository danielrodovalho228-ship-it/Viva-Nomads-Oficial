/*
  E1471 F6+, tela 18 do mockup (Verificação de identidade): o painel "A sua verificação" (os passos, com o estado real)
  e "Como funciona". Só o que a casa sabe: documento com foto, prova de vida, 12 meses de validade (identidade/passos.ts).
  Fora, até haver dado: "Checagens regulares" e "Confirmada em" (a casa não guarda nenhum dos dois) e a promessa de
  destravar a pergunta protegida.
  Roda: node --test src/lib/ferramentas/f6-tela18-verificacao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TITULO_SUA_VERIFICACAO, COMO_FUNCIONA_VERIFICACAO } from "./verificacao-tela.ts";
import { passosDaVerificacao } from "../identidade/passos.ts";

const TELA = readFileSync(new URL("../../app/(dashboard)/dashboard/verificacao/page.tsx", import.meta.url), "utf8");

test("V1: os textos, e o que dizem bate com os passos da casa", () => {
  assert.equal(TITULO_SUA_VERIFICACAO, "A sua verificação");
  assert.equal(COMO_FUNCIONA_VERIFICACAO, "A confirmação junta documento com foto e prova de vida, feitas com o parceiro de verificação. Vale 12 meses; depois, confirma-se de novo.");
  const rotulos = passosDaVerificacao({ estado: "confirmada", validoAte: null, vencidaEm: null, acao: null }).map((p) => p.rotulo);
  assert.deepEqual(rotulos, ["Documento com foto", "Prova de vida", "Validade de 12 meses"]);
  assert.doesNotMatch(COMO_FUNCIONA_VERIFICACAO, /pergunta protegida|checage/i);
});

test("V2: o painel dos passos tem o título e o Como funciona fica logo abaixo, nos dois fluxos", () => {
  // ASSERÇÃO ALTERADA (veredito DEFEITO da Pista 4 à F6 @345aba532, F6-4): o título do cartão em .sec do mockup (16,5/800), e
  // "Como funciona" num cartão próprio; antes <Panel title={TITULO_SUA_VERIFICACAO}> e o Como funciona depois de um traço.
  assert.match(TELA, /<p className="vn-sec">\{TITULO_SUA_VERIFICACAO\}<\/p>/);
  assert.match(TELA, /<Panel data-testid="verificacao-como-funciona">/);
  // ASSERÇÃO ALTERADA (veredito DEFEITO da Pista 4 à F6, 7717579466: a tela 18 na forma do mockup, o estado em vez dos 3 passos): o painel é o do estado (EstadoDaVerificacaoPainel).
  const passos = TELA.slice(TELA.indexOf("function EstadoDaVerificacaoPainel"), TELA.indexOf("type StatusCaf"));
  assert.match(passos, /COMO_FUNCIONA_VERIFICACAO/);
});

/*
  F6-1 (reverificação da Pista 4 ao #4753): a 390 o texto dos passos ficava numa coluna de 31 px, uma palavra por linha.
  O passo é uma linha flexível que quebra (flex-wrap); o texto tinha `flex-1` com base 0, por isso nunca obrigava o selo
  e a ação a descer e encolhia até caber. Com a base de 12rem, abaixo dessa largura é o selo que desce para a linha
  seguinte, e o texto fica com a largura da linha.
*/
test("F6-1: o texto do passo tem base de 12rem: a 390 o selo desce, o texto não encolhe", () => {
  // ASSERÇÃO ALTERADA (veredito DEFEITO da Pista 4 à F6, 7717579466: a tela 18 na forma do mockup, o estado em vez dos 3 passos): sem passos, a linha do estado é rótulo → valor numa linha flexível que quebra; nenhum dos dois tem
  // flex-1 de base 0, por isso, a 390, o valor desce inteiro para a linha seguinte em vez de encolher numa coluna.
  const painel = TELA.slice(TELA.indexOf("function EstadoDaVerificacaoPainel"), TELA.indexOf("type StatusCaf"));
  // ASSERÇÃO ALTERADA (resíduo do veredito 7720626617: a linha em vn-rule, 14,5 px do .rule do mockup; o rótulo e o valor já
  // não fixam 14 px com text-sm): a linha continua flexível e quebra, e o valor continua sem flex-1.
  assert.match(painel, /<div key=\{l\.rotulo\} className="vn-rule flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2" data-testid="verificacao-estado-linha">/);
  assert.match(painel, /<dd className="font-semibold text-ink">\{l\.valor\}<\/dd>/);
  assert.doesNotMatch(painel, /flex-1/);
});
