/*
  Pista 3 (mordida do #4574): sem o valor (o ensaio do protótipo), a pergunta do 5.2 mostra "Sim" marcado e nenhum aviso.
  Roda: node --test src/components/cadastro-v2/e-mobiliado-pista3.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);
const { ObrigatoriosVista } = await import("./etapa-comodidades.tsx");
const { fichaVazia } = await import("../../lib/ficha-dentro/ficha-dentro.ts");

const nada = () => {};
const priv = { semCamerasInterior: false, camerasExternas: "", tipoAcesso: null, senhaTrocadaEstadia: false };
const base = { mbps: "", aoMbps: nada, semInternet: false, privacidade: priv, aoPrivacidade: nada, ficha: fichaVazia(1), aoFicha: nada };

test("P3-R1: sem o valor, 'Sim' vem marcado e não há aviso de rascunho", () => {
  const html = renderToStaticMarkup(h(ObrigatoriosVista, base as never));
  assert.match(html, /data-testid="v2-mobiliado-sim"><input type="radio"[^>]* checked="" value="sim"\/>/);
  assert.doesNotMatch(html, /checked="" value="ainda-nao"/);
  assert.doesNotMatch(html, /v2-mobiliado-aviso/);
});
