/*
  Mensagens, fatia 2 (mockups aprovados, telas 3, 4 e 10) — os textos e as linhas da pergunta. Regra pura.
  Roda: node --test --experimental-strip-types src/lib/mensagens/pergunta-tela.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  tituloDoSelo,
  contextoDaPergunta,
  linhasDoSeloPrevio,
  linhasQuemPergunta,
  AVISO_SEGURANCA_PERGUNTA,
  LINHA_NOME_E_PERGUNTA,
  LINHA_IDENTIDADE_CONFIRMADA,
} from "./pergunta-tela.ts";

test("PT-1 (tela 10): 'O que <nome> vai ver' com o primeiro nome, sem artigo; sem nome, 'o proprietário'", () => {
  assert.equal(tituloDoSelo("Paulo Mendes"), "O que Paulo vai ver");
  assert.equal(tituloDoSelo("  Ana   Paula Souza "), "O que Ana vai ver");
  assert.equal(tituloDoSelo(""), "O que o proprietário vai ver");
  assert.equal(tituloDoSelo(null), "O que o proprietário vai ver");
});

test("PT-2: o contexto do formulário: anúncio · cidade (sem cidade, só o anúncio)", () => {
  assert.equal(contextoDaPergunta("Casa 3 quartos · Tibery", "Uberlândia"), "Casa 3 quartos · Tibery · Uberlândia");
  assert.equal(contextoDaPergunta("Studio", null), "Studio");
});

test("PT-3 (tela 10): a prévia do selo leva sempre o nome e a pergunta; a identidade SÓ confirmada", () => {
  assert.deepEqual(linhasDoSeloPrevio({ estado: "confirmada" }), [LINHA_NOME_E_PERGUNTA, LINHA_IDENTIDADE_CONFIRMADA]);
  // Nada de "por confirmar": a conferência da equipa, o laudo vencido, a leitura que falhou e o sem sessão não entram.
  for (const estado of ["vencida", "conferida_equipe", "simulavel", "em_breve", "indisponivel"])
    assert.deepEqual(linhasDoSeloPrevio({ estado }), [LINHA_NOME_E_PERGUNTA], estado);
  assert.deepEqual(linhasDoSeloPrevio(null), [LINHA_NOME_E_PERGUNTA]);
});

test("PT-4 (tela 3): 'Quem pergunta' só com as linhas confirmadas que vieram; nenhuma = sem cartão", () => {
  assert.deepEqual(linhasQuemPergunta(["Identidade confirmada pela CAF", " E-mail verificado ", "", null]), ["Identidade confirmada pela CAF", "E-mail verificado"]);
  assert.equal(linhasQuemPergunta([]), null);
  assert.equal(linhasQuemPergunta(["", "  "]), null);
  assert.equal(linhasQuemPergunta(null), null);
});

test("PT-5 (tela 10): o aviso de segurança diz o que não partilhar e que a conversa fica na Viva", () => {
  assert.match(AVISO_SEGURANCA_PERGUNTA, /^Para a sua segurança: não compartilhe telefone, e-mail nem redes sociais antes do aceite\./);
  assert.match(AVISO_SEGURANCA_PERGUNTA, /a conversa fica toda aqui dentro\.$/);
});
