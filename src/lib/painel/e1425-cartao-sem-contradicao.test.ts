/*
  E1425, prova das 18h (13/12/2026): um cartão de Meus imóveis dizia ao mesmo tempo "Disponível agora" (bloco do preço, lido
  só da data declarada availableFrom) e "Ocupada até 23/12/2026" (linha da ocupação, lida das estadias de verdade). Duas fontes
  para a mesma pergunta. Cura: na casa no ar, a disponibilidade sai só da linha da ocupação; o bloco do preço não repete a
  data declarada. Rascunho e pausado não têm linha da ocupação e seguem com a data declarada. Falhou a leitura da ocupação →
  nenhuma disponibilidade no cartão (nunca a data declarada por palpite).
  Roda: node --test src/lib/painel/e1425-cartao-sem-contradicao.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { rotuloPreco } from "../cartao-preco.ts";
import { disponivelDoPrecoNoCartaoDoDono, linhaDaOcupacao } from "./ocupacao-meus-imoveis.ts";

// 13/12/2026, 18h em Brasília (a hora da prova).
const HOJE = new Date("2026-12-13T21:00:00Z");
const casa = { availableFrom: "2026-01-01", minPeriodDays: 30 };
const estadia = [{ inicio: "2026-11-24", fim: "2026-12-23", tipo: "ocupado" as const }];

test("o caso da prova: a data declarada sozinha diria 'Disponível agora' com a casa ocupada", () => {
  const preco = rotuloPreco({ mensal: 3000, meses: 1, disponivelEm: casa.availableFrom, hoje: HOJE });
  assert.equal(preco.disponivel, "Disponível agora");
  assert.equal(linhaDaOcupacao(casa, estadia, HOJE), "Ocupada até 23/12/2026. Livre a partir de 24/12/2026.");
});

test("casa no ar: o bloco do preço não diz disponibilidade (a linha da ocupação é a única fonte)", () => {
  assert.equal(disponivelDoPrecoNoCartaoDoDono("active", "Disponível agora"), null);
  assert.equal(disponivelDoPrecoNoCartaoDoDono("active", "Disponível a partir de 10/01/2027"), null);
});

test("rascunho e pausado (sem linha da ocupação): seguem com a data declarada", () => {
  assert.equal(disponivelDoPrecoNoCartaoDoDono("draft", "Disponível agora"), "Disponível agora");
  assert.equal(disponivelDoPrecoNoCartaoDoDono("paused", "Disponível a partir de 10/01/2027"), "Disponível a partir de 10/01/2027");
  assert.equal(disponivelDoPrecoNoCartaoDoDono("draft", null), null);
});

test("o cartão do dono passa o rótulo do preço pelo filtro (fonte)", () => {
  const fonte = fonteSemComentarios(readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/imoveis-client.tsx", import.meta.url), "utf8"));
  const corpo = fonte.slice(fonte.indexOf("function rotuloDoCartaoDoDono"));
  assert.match(corpo.slice(0, 600), /disponivel:\s*disponivelDoPrecoNoCartaoDoDono\(p\.status,\s*r\.disponivel\)/);
});
