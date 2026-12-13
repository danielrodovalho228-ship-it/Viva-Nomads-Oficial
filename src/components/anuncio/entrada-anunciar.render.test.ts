/*
  Tela 14 do mockup menu-destinos-celular.html — a entrada do "Anuncie o seu imóvel", RENDERIZADA:
   • R1 sem rascunho: o título, a linha de contexto, "Como é o cadastro" (10 passos, guardar e sair, o rascunho
     guardado), "Quanto custa" com a regra única da taxa (a mesma frase de /precos), e UM primário, "Começar o
     cadastro", que leva ao cadastro direto (?novo=1), sem qualificação nenhuma antes;
   • R2 com rascunho: o cartão "Você tem um rascunho" com o título dele e o "N% pronto" (a prontidão única), e
     "Continuar" para AQUELE rascunho; continua um primário só;
   • R3 nenhum texto da qualificação prévia na entrada.
  Roda: node --test src/components/anuncio/entrada-anunciar.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type JSX } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("../cadastro-v2/render-harness/loader.mjs", import.meta.url);

const { EntradaAnunciar } = await import("./entrada-anunciar.tsx");
const { TEXTO_REGRA_UNICA } = await import("../../lib/cobranca/regra.ts");

type C = (p: Record<string, unknown>) => JSX.Element | null;
const r = (p: Record<string, unknown>) => renderToStaticMarkup(h(EntradaAnunciar as unknown as C, p));
const esc = (s: string) => renderToStaticMarkup(h("span", null, s)).slice(6, -7);
const tem = (html: string, s: string) => assert.ok(html.includes(esc(s)), `falta: ${s}`);
const primarios = (html: string) => (html.match(/data-cta="primary"/g) ?? []).length;
const etiqueta = (html: string, id: string) => html.match(new RegExp(`<[a-z]+[^>]*data-testid="${id}"[^>]*>`))?.[0] ?? "";

test("R1 sem rascunho: como é, quanto custa e um primário que começa o cadastro direto", () => {
  const html = r({ rascunho: null });
  tem(html, "Anunciar a sua casa");
  tem(html, "Casas mobiliadas para estadias de 30 a 180 dias, com contrato de verdade.");
  tem(html, "Como é o cadastro");
  tem(html, "10 passos curtos, com guardar e sair quando quiser. Fotos por cômodo, as regras da casa, o preço com tudo à vista e a revisão no fim. O rascunho fica guardado.");
  tem(html, "Quanto custa");
  tem(html, TEXTO_REGRA_UNICA);
  assert.equal(primarios(html), 1);
  const comecar = etiqueta(html, "anunciar-comecar");
  assert.match(comecar, /href="\/dashboard\/imoveis\/novo\?novo=1"/);
  assert.match(comecar, /data-cta="primary"/);
  tem(html, "Começar o cadastro");
  assert.equal(etiqueta(html, "anunciar-rascunho"), "");
});

test("R2 com rascunho: o cartão dele com a prontidão e Continuar para aquele rascunho", () => {
  const html = r({ rascunho: { id: "r-1", titulo: "Casa em Santa Mônica", pronto: "60% pronto" } });
  assert.notEqual(etiqueta(html, "anunciar-rascunho"), "");
  tem(html, "Você tem um rascunho");
  tem(html, "Casa em Santa Mônica");
  tem(html, "60% pronto");
  assert.match(etiqueta(html, "anunciar-continuar"), /href="\/dashboard\/imoveis\/novo\?draft=r-1"/);
  tem(html, "Continuar");
  assert.equal(primarios(html), 1, "o Continuar não disputa o primário");
});

test("R3 nenhuma qualificação prévia na entrada", () => {
  for (const html of [r({ rascunho: null }), r({ rascunho: { id: "x", titulo: "T", pronto: "0% pronto" } })]) {
    assert.doesNotMatch(html, /qualifica/i);
    assert.doesNotMatch(html, /<input|<form/);
  }
});
