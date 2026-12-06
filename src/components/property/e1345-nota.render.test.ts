/*
  E1345, mordida da Pista 3 (05/12) — prova de RENDERIZAÇÃO do desenho da nota do imóvel (o .tsx real; só o ícone é
  dublê, e1345-render-harness/loader.mjs). A página do imóvel (topo) e o comparar (linha "Avaliação") usam o MESMO
  componente, por isso o MESMO formato:
   • com nota: a estrela e "4,7 · 3 avaliações do imóvel", visíveis (nada as esconde);
   • no anúncio de exemplo, a nota do topo leva às avaliações ilustrativas (#avaliacoes);
   • sem avaliações: a pílula "Novo na plataforma" — na página e no comparar.
  Roda: node --test src/components/property/e1345-nota.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

register("./e1345-render-harness/loader.mjs", import.meta.url);
const { NotaDoImovelTopo, NotaNaCelula } = await import("./nota-do-imovel.tsx");

const ESTRELA = '<svg data-icone="estrela" aria-hidden="true"></svg>';
const PILULA = '<span class="inline-flex items-center rounded-full bg-sage px-3 py-1 text-xs font-semibold text-white" data-testid="nota-sem-avaliacoes">Novo na plataforma</span>';
const ESCONDE = /(?:^|\s)(sr-only|hidden|invisible|opacity-0|text-transparent|h-0|w-0|size-0|scale-0)(?=\s|$)/;
const semEsconder = (html: string) => {
  for (const m of html.matchAll(/class="([^"]*)"/g)) assert.doesNotMatch(m[1], ESCONDE, m[1]);
  assert.doesNotMatch(html, /\shidden(?:=|\s|>)|display:\s*none|visibility:\s*hidden/);
};

test("anúncio real com nota: a estrela e o texto, visíveis, sem ligação (página)", () => {
  const html = renderToStaticMarkup(h(NotaDoImovelTopo, { nota: { media: 4.5, n: 8 }, exemplo: false }));
  assert.equal(html, `<span class="inline-flex items-center gap-1 text-sm font-semibold tabular-nums text-forest" data-testid="nota-do-imovel">${ESTRELA}4,5 · 8 avaliações do imóvel</span>`);
  semEsconder(html);
});

test("anúncio de exemplo com nota: a estrela e o texto numa ligação para #avaliacoes (página)", () => {
  const html = renderToStaticMarkup(h(NotaDoImovelTopo, { nota: { media: 4.7, n: 3 }, exemplo: true }));
  assert.match(html, new RegExp(`^<a href="#avaliacoes" data-testid="estrelas-titulo" class="alvo-toque inline-flex items-center gap-1 text-sm font-semibold tabular-nums text-forest hover:underline">${ESTRELA}4,7 · 3 avaliações do imóvel</a>$`));
  semEsconder(html);
});

test("sem avaliações: a mesma pílula na página e no comparar", () => {
  assert.equal(renderToStaticMarkup(h(NotaDoImovelTopo, { nota: null, exemplo: false })), PILULA);
  assert.equal(renderToStaticMarkup(h(NotaDoImovelTopo, { nota: null, exemplo: true })), PILULA);
  assert.equal(renderToStaticMarkup(h(NotaNaCelula, { texto: "Novo na plataforma" })), PILULA);
});

test("no comparar, a célula da nota tem a estrela e o texto da mesma fonte, visíveis", () => {
  const html = renderToStaticMarkup(h(NotaNaCelula, { texto: "4,7 · 3 avaliações do imóvel" }));
  assert.equal(html, `<span class="inline-flex items-center gap-1 text-sm font-semibold tabular-nums text-forest" data-testid="comparar-avaliacao">${ESTRELA}4,7 · 3 avaliações do imóvel</span>`);
  semEsconder(html);
});

test("a página do imóvel e o comparar usam este componente (e mais nenhum desenho da nota)", () => {
  const detalhe = fonteSemComentarios(readFileSync(new URL("../../app/(public)/imoveis/[id]/property-detail.tsx", import.meta.url), "utf8"));
  assert.match(detalhe, /<NotaDoImovelTopo nota=\{nota\} exemplo=\{exemplo\} \/>/);
  assert.doesNotMatch(detalhe, /Novo na plataforma|TEXTO_SEM_AVALIACOES|textoDaNota\(/);
  const comparar = fonteSemComentarios(readFileSync(new URL("../../app/(public)/comparar/page.tsx", import.meta.url), "utf8"));
  assert.match(comparar, /\{l\.chave === "avaliacao" \? <NotaNaCelula texto=\{v\} \/> : v\}/);
  assert.doesNotMatch(comparar, /Novo na plataforma|<Star\b/);
});
