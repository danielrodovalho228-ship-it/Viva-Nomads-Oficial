// Menu tela 4: a ligação na lista de Meus pedidos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const c = readFileSync(new URL("../../app/(dashboard)/dashboard/pedidos/pedidos-client.tsx", import.meta.url), "utf8");

test("MPML-1 cada cartão mostra a linha do andamento, com as respostas daquele pedido", () => {
  assert.match(c, /const andamento = linhaDoAndamento\(p, rs\);/);
  assert.match(c, /\{andamento && \(/);
  assert.match(c, /data-testid="meu-pedido-andamento"/);
});

test("MPML-2 o Como funciona junta o limite e o sino, num bloco só", () => {
  assert.match(c, /data-testid="pedidos-como-funciona"/);
  assert.match(c, />Como funciona</);
  assert.match(c, /\{temVaga \? TEXTO_LIMITE : TEXTO_LIMITE_CHEIO\} \{TEXTO_COMO_FUNCIONA_SINO\}/);
});
