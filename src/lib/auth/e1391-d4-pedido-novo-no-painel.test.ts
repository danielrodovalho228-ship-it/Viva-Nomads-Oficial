/*
  E1391 D4 (lote 2, 11/12): logado, o pedido novo (e a edição, ?editar=) abria na casca pública — aviso de testes, menu
  e rodapé do site; a 390, o cabeçalho público junto com a barra de abas. A regra: com sessão, /pedidos/novo vai para
  /dashboard/pedidos/novo, com a mesma query; o visitante segue na página pública. A guarda (src/proxy.ts) lê isto.
  Roda: node --test src/lib/auth/e1391-d4-pedido-novo-no-painel.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pedidoNovoNoPainel } from "./pedido-novo-no-painel.ts";

test("D4: logado, /pedidos/novo vai para o painel com a mesma query; o visitante fica", () => {
  assert.equal(pedidoNovoNoPainel("/pedidos/novo", "", true), "/dashboard/pedidos/novo");
  assert.equal(pedidoNovoNoPainel("/pedidos/novo", "?editar=abc&cidade=Uberl%C3%A2ndia", true), "/dashboard/pedidos/novo?editar=abc&cidade=Uberl%C3%A2ndia");
  assert.equal(pedidoNovoNoPainel("/pedidos/novo", "?editar=abc", false), null);
  for (const outro of ["/pedidos", "/pedidos/novo/x", "/dashboard/pedidos/novo", "/buscar"]) assert.equal(pedidoNovoNoPainel(outro, "", true), null, outro);
});

test("D4: a guarda usa a regra e a rota do painel existe e mostra o mesmo formulário", () => {
  const proxy = readFileSync(new URL("../../proxy.ts", import.meta.url), "utf8");
  assert.match(proxy, /pedidoNovoNoPainel\(pathname, request\.nextUrl\.search, !!user\)/);
  const pagina = readFileSync(new URL("../../app/(dashboard)/dashboard/pedidos/novo/page.tsx", import.meta.url), "utf8");
  assert.match(pagina, /from "@\/app\/\(public\)\/pedidos\/novo\/page"/);
});
