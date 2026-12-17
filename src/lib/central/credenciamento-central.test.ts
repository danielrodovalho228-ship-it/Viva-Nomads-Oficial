/*
  Central da equipe, fatia 2c: a frase que a equipe lê quando a decisão do credenciamento falha no banco
  (Pista 3, #4632, E1–E3). Duas pessoas que decidem ao mesmo tempo, o motivo em falta e quem não é admin têm cada uma
  a sua frase; o resto cai na frase genérica, sem mostrar o erro cru.
  Roda: node --test src/lib/central/credenciamento-central.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fraseDoErroDaDecisao } from "./credenciamento-central.ts";

test("E1: o conflito (P0002) pede para atualizar a página", () => {
  assert.equal(fraseDoErroDaDecisao({ code: "P0002", message: "o credenciamento já mudou de situação" }), "Este credenciamento já mudou de situação. Atualize a página.");
});

test("E2: o motivo em falta (motivo_chk do registo) pede o motivo", () => {
  const e = { code: "23514", message: 'new row for relation "registo_acoes_equipe" violates check constraint "registo_acoes_equipe_motivo_chk"' };
  assert.equal(fraseDoErroDaDecisao(e), "Escreva o motivo: o avaliador precisa de saber porquê.");
});

test("E3: quem não é admin ouve que só a equipe decide", () => {
  assert.equal(fraseDoErroDaDecisao({ code: "42501", message: "o autor de uma acção da equipe tem de ser admin" }), "Só a equipe da Viva decide o credenciamento.");
});

test("o resto cai na frase genérica, sem o erro cru", () => {
  assert.equal(fraseDoErroDaDecisao({ code: "XX000", message: "boom" }), "Não foi possível registar a decisão agora. Tente de novo.");
  assert.equal(fraseDoErroDaDecisao({ code: null, message: null }), "Não foi possível registar a decisão agora. Tente de novo.");
});
