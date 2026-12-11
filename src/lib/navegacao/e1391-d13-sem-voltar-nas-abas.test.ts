/*
  E1391 (lote 2, D13) — o mural e Meus pedidos são abas do painel (a fileira de subabas está logo acima): sem o
  "← Voltar" repetido debaixo delas. A tela do pedido novo dentro do painel (um fluxo) guarda o voltar.
  Roda: node --test src/lib/navegacao/e1391-d13-sem-voltar-nas-abas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { painelMostraVoltar } from "./voltar-painel.ts";

test("D13: o mural e Meus pedidos não repetem o '← Voltar' debaixo das subabas", () => {
  for (const p of ["/dashboard/pedidos-cidade", "/dashboard/pedidos", "/dashboard/pedidos/"]) assert.equal(painelMostraVoltar(p), false, p);
  assert.equal(painelMostraVoltar("/dashboard/pedidos/novo"), true);
});
