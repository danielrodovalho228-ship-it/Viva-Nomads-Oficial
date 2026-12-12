/*
  Vistoria guiada — o botão do site que pede a vistoria ao app (AbrirVistoriaNoApp). Fora do app (sem a casca), não
  desenha nada; dentro, desenha os dois pedidos e cada toque manda a mensagem exata pela ponte.
  Roda: node --test src/components/estadia/e2410-abrir-vistoria-no-app.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("../cadastro-v2/render-harness/loader.mjs", import.meta.url);
register("../cadastro-v2/render-harness/espiao-jsx.mjs", import.meta.url);

const { PedidosDaVistoria } = await import("./abrir-vistoria-no-app.tsx");
const U = "8b1f0c2e-1d2a-4c3b-9e8f-0a1b2c3d4e5f";

test("os dois pedidos, entrada e saída, com o aviso de teste do piloto", () => {
  const html = renderToStaticMarkup(h(PedidosDaVistoria, { conta: U, enviar: () => {} }));
  assert.match(html, /data-testid="abrir-vistoria-entrada"/);
  assert.match(html, /data-testid="abrir-vistoria-saida"/);
  assert.match(html, /Teste do piloto/);
});

test("cada toque manda a mensagem exata do contrato do app", () => {
  const enviadas: string[] = [];
  const espiao = new Map<string, Record<string, unknown>>();
  (globalThis as { __espiaoJsx?: unknown }).__espiaoJsx = espiao;
  renderToStaticMarkup(h(PedidosDaVistoria, { conta: U, enviar: (m: string) => enviadas.push(m) }));
  (globalThis as { __espiaoJsx?: unknown }).__espiaoJsx = undefined;
  (espiao.get("abrir-vistoria-entrada")?.onClick as () => void)();
  (espiao.get("abrir-vistoria-saida")?.onClick as () => void)();
  assert.deepEqual(enviadas.map((m) => JSON.parse(m)), [
    { tipo: "abrir-vistoria", fluxo: "entrada", conta: U },
    { tipo: "abrir-vistoria", fluxo: "saida", conta: U },
  ]);
});

test("fora do app (no servidor, sem a casca) o componente não desenha nada", async () => {
  const { AbrirVistoriaNoApp } = await import("./abrir-vistoria-no-app.tsx");
  assert.equal(renderToStaticMarkup(h(AbrirVistoriaNoApp, { conta: U })), "");
});
