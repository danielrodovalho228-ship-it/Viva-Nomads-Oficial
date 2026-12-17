/*
  Grupo C do laboratório (t820, coordenador 16/12): no passo 3 o título da etapa é o h1 e "Como o anúncio aparece" vinha em
  h3, um pulo de nível (h1→h3) que o leitor de ecrã lê como secção perdida. Passa a h2, com a MESMA classe: o desenho do
  protótipo (passo-03-*.png) não muda, só o nível do título.
  Roda: node --test src/components/cadastro-v2/gc-t820-vista-publica-titulo.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { VistaPublicaEndereco } = await import("./etapa-endereco.tsx");
const { ENDERECO } = await import("../../lib/prototipos/cadastro/textos.ts");

test("GC-T820: \"Como o anúncio aparece\" é h2 (sem pulo h1→h3), com a classe do protótipo", () => {
  const html = renderToStaticMarkup(h(VistaPublicaEndereco, { bairro: "Cazeca", cidade: "Uberlândia", uf: "MG" }));
  assert.match(html, new RegExp(`<h2 id="vista-publica-endereco-titulo" class="text-sm font-semibold text-ink">${ENDERECO.publica.titulo}</h2>`));
  assert.doesNotMatch(html, /<h[3-6]\b/);
});
