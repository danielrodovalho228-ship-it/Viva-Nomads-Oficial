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
  assert.match(TELA, /<Panel title=\{TITULO_SUA_VERIFICACAO\}>/);
  assert.match(TELA, /data-testid="verificacao-como-funciona"/);
  const passos = TELA.slice(TELA.indexOf("function PassosDaVerificacao"), TELA.indexOf("type StatusCaf"));
  assert.match(passos, /COMO_FUNCIONA_VERIFICACAO/);
});
