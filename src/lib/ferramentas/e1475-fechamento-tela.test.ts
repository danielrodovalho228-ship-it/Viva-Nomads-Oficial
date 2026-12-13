/*
  E1475 (Pista 4, ronda 6 sobre a F0, tela 15 "Fechamento"): dentro de Ferramentas, a tela abre a LISTA dos fechamentos
  (um cartão por contrato e "Ver o fechamento"), mesmo com um só; o detalhe só com o `?c=` pedido. E um voltar só: o
  "← Voltar" das ferramentas; o "← Interessados" do assistente não aparece dentro de Ferramentas.
  Fora de Ferramentas (/dashboard/fechamento), tudo como estava.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { vistaDoFechamento, voltarDoAssistente } from "../fechamento/vista.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(p, "utf8");

test("F1 em Ferramentas, com um fechamento só e sem pedido: a lista (o cartão), não o fluxo inteiro", () => {
  assert.equal(vistaDoFechamento({ pedido: false, linhas: 1, naoEncontrado: false, temContexto: true, listaPrimeiro: true }), "lista");
  assert.equal(vistaDoFechamento({ pedido: false, linhas: 3, naoEncontrado: false, temContexto: true, listaPrimeiro: true }), "lista");
  // O `?c=` pedido continua a abrir o detalhe.
  assert.equal(vistaDoFechamento({ pedido: true, linhas: 1, naoEncontrado: false, temContexto: true, listaPrimeiro: true }), "detalhe");
  // Sem fechamentos na lista mas com contexto: o detalhe (nada a listar); sem nada: o vazio.
  assert.equal(vistaDoFechamento({ pedido: false, linhas: 0, naoEncontrado: false, temContexto: true, listaPrimeiro: true }), "detalhe");
  assert.equal(vistaDoFechamento({ pedido: false, linhas: 0, naoEncontrado: false, temContexto: false, listaPrimeiro: true }), "vazio");
});

test("F2 fora de Ferramentas, como estava: com um só, o detalhe", () => {
  assert.equal(vistaDoFechamento({ pedido: false, linhas: 1, naoEncontrado: false, temContexto: true }), "detalhe");
  assert.equal(vistaDoFechamento({ pedido: false, linhas: 1, naoEncontrado: false, temContexto: true, listaPrimeiro: false }), "detalhe");
});

test("F3 um voltar só: dentro de Ferramentas o assistente não põe o '← Interessados'", () => {
  assert.equal(voltarDoAssistente("/dashboard/ferramentas/fechamento"), null);
  assert.deepEqual(voltarDoAssistente("/dashboard/fechamento"), { href: "/dashboard/leads", rotulo: "Interessados" });
});

test("F4 o cliente lê o caminho: listaPrimeiro e o voltar do assistente vêm de Ferramentas", () => {
  const c = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/fechamento/closing-client.tsx"));
  assert.match(c, /listaPrimeiro: pathname\.startsWith\("\/dashboard\/ferramentas\/"\)/);
  assert.match(c, /<ClosingFlow key=\{[^}]*\}[^>]*voltar=\{voltarDoAssistente\(pathname\)\}/);
  const f = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/fechamento/closing-flow.tsx"));
  assert.match(f, /\{voltar && <VoltarLista href=\{voltar\.href\} rotulo=\{voltar\.rotulo\} \/>\}/);
  assert.doesNotMatch(f, /<VoltarLista href="\/dashboard\/leads" rotulo="Interessados" \/>/);
});
