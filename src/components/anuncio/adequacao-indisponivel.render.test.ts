/*
  Adequação silenciosa (cura): a página direta do anúncio no ar fora do público, desenhada de verdade (o .tsx real no
  harness do E1294). Diz "Este anúncio não está disponível no momento", com o título e a cidade, e segue para a busca —
  sem valores, sem fotografias, sem botão de pedido e sem o motivo (o motivo é do dono, no painel).
  Roda: node --test src/components/anuncio/adequacao-indisponivel.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("../property/e1294-render-harness/loader.mjs", import.meta.url);
const { AnuncioIndisponivel } = await import("./anuncio-indisponivel.tsx");

test("AI-1 a mensagem, o título e o caminho para a busca da cidade; nada do anúncio além disso", () => {
  const html = renderToStaticMarkup(h(AnuncioIndisponivel, { titulo: "Studio no Centro", cidade: "Uberlândia" }));
  assert.ok(html.includes("Este anúncio não está disponível no momento"), html);
  assert.ok(html.includes("Studio no Centro"));
  assert.match(html, /href="\/buscar\?cidade=Uberl%C3%A2ndia"/);
  assert.match(html, /data-testid="anuncio-indisponivel"/);
  assert.doesNotMatch(html, /R\$|<img|padrão mínimo|adequação|Candidatar|Pedir/i);
});

test("AI-2 sem cidade, o caminho é a busca", () => {
  const html = renderToStaticMarkup(h(AnuncioIndisponivel, { titulo: "Studio", cidade: null }));
  assert.match(html, /href="\/buscar"/);
});
