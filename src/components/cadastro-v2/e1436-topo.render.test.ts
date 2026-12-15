/*
  E1436 (fatia 1) — a barra do topo tem a mesma altura em todas as etapas. Com o texto "Etapa N de 10 · Nome" e as
  pílulas na mesma linha (flex-wrap), a quebra dependia dos rótulos das pílulas (feitas: "✓ Tipo"; por fazer: "3 · Fotos"):
  a 1280 px, umas etapas tinham a barra em duas linhas e outras numa, e o título saltava 32 px de uma etapa para outra
  (t646). O texto fica sempre na sua linha e as pílulas na de baixo.
  Roda: node --test src/components/cadastro-v2/e1436-topo.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { TopoPassos } = await import("./topo-passos.tsx");

const passos = Array.from({ length: 10 }, (_, i) => ({ n: i + 1, nome: `Etapa ${i + 1}`, estado: i === 0 ? "feito" : "falta", faltam: i === 0 ? [] : ["algo"] })) as never;

test("o texto e as pílulas em linhas próprias: a altura não depende dos rótulos", () => {
  const html = renderToStaticMarkup(h(TopoPassos, { n: 3, passos, texto: "Etapa 3 de 10 · Fotos", pilula: (n: number, feita: boolean) => (feita ? `✓ ${n}` : `${n} · X`) }));
  const linha = html.match(/<nav[^>]*data-testid="v2-topo"><div class="([^"]*)"/)?.[1] ?? "";
  const c = linha.split(/\s+/);
  assert.ok(c.includes("flex-col"), linha);
  assert.ok(!c.includes("flex-wrap"), linha);
});
