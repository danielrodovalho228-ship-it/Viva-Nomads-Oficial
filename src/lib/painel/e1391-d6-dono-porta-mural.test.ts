/*
  E1391 (lote 2, D6) — o Início do proprietário tem a porta do mural ("Pedidos na cidade"); a "Peça na Viva" dele não
  oferece a ação do morador ("Publicar pedido de moradia").
  Roda: node --test src/lib/painel/e1391-d6-dono-porta-mural.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { PECA_NA_VIVA } from "./inicio-dono.ts";

test("D6: a Peça na Viva do proprietário leva ao mural e não oferece o pedido de moradia do morador", () => {
  const hrefs = [PECA_NA_VIVA.principal.href, PECA_NA_VIVA.secundario.href];
  assert.ok(hrefs.includes("/dashboard/pedidos-cidade"), `sem a porta do mural: ${hrefs.join(", ")}`);
  assert.ok(!hrefs.some((h) => h.includes("/pedidos/novo")), "o proprietário recebe a ação do morador");
  assert.notEqual(PECA_NA_VIVA.principal.rotulo, "Publicar pedido de moradia");
});
