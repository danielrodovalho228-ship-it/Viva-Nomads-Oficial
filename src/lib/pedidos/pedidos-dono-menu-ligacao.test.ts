/*
  Menu, telas 2 e 3 — LIGAÇÃO: o filtro chega ao mural do dono e o detalhe tem página própria, sem leitura nova.
  Roda: node --test --experimental-strip-types src/lib/pedidos/pedidos-dono-menu-ligacao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const raiz = new URL("../../../", import.meta.url);
const ler = (p: string) => readFileSync(new URL(p, raiz), "utf8");

test("PDL-1 o mural: o filtro Combinam comigo / Todos e a porta do detalhe em cada cartão", () => {
  const c = ler("src/app/(dashboard)/dashboard/pedidos-cidade/pedidos-dono-client.tsx");
  assert.match(c, /filtrarPorCombina\(/);
  assert.match(c, /contagemDoFiltro\(/);
  assert.match(c, /data-testid=\{f === "combinam" \? "filtro-combinam" : "filtro-todos"\}/);
  assert.match(c, /href=\{`\/dashboard\/pedidos-cidade\/\$\{p\.id\}`\}/);
});

test("PDL-2 o detalhe: a mesma leitura do mural (sem consulta nova), 404 quando o pedido não é do mural deste dono", () => {
  const p = ler("src/app/(dashboard)/dashboard/pedidos-cidade/[id]/page.tsx");
  assert.match(p, /getPedidosParaProprietario\(\{ exigir: true \}\)/);
  assert.match(p, /if \(!p\) notFound\(\);/);
  assert.match(p, /\{d\.convidar && \(/);
  assert.match(p, /detalheDoPedidoParaDono\(/);
  assert.match(p, /TEXTO_CONTACTO_SO_NA_VIVA/);
  assert.match(p, /data-testid="pedido-dono-detalhe"/);
  assert.match(p, /data-testid="pedido-dono-convidar"/);
});
