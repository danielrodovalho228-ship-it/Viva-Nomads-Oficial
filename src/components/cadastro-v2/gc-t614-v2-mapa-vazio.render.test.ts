/*
  Grupo C do laboratório (t614/t621, passo 3, coordenador 16/12): antes de haver rua, cidade e pino, o real não monta o
  mapa e a caixa v2-mapa fica cinzenta, só com a legenda do pino. É o desenho aprovado (passo-03-vazio-*.png), mas a
  caixa não dizia porque está vazia, e a varredura lia "área de foto vazia". Sem exceção por nome (ORDEM-DUET-2136): o
  estado vem DECLARADO, um role="status" com texto só para o leitor de ecrã (sr-only), sem mudar um píxel do protótipo.
  Roda: node --test --experimental-strip-types src/components/cadastro-v2/gc-t614-v2-mapa-vazio.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { EnderecoVista } = await import("./etapa-endereco.tsx");
const { ENDERECO } = await import("../../lib/prototipos/cadastro/textos.ts");

const vazios = { busca: "", cep: "", rua: "", numero: "", complemento: "", bairro: "", cidade: "", estado: "" };
const caixa = (html: string) => {
  const i = html.indexOf('data-testid="v2-mapa"');
  assert.ok(i > 0, "a caixa v2-mapa existe");
  return html.slice(i, html.indexOf(ENDERECO.pino, i));
};

test("GC-T614-3: sem mapa, a caixa declara o estado (role=status, sr-only, com texto)", () => {
  const html = renderToStaticMarkup(h(EnderecoVista, { valores: vazios, comPino: false }));
  assert.match(caixa(html), new RegExp(`<p role="status" class="sr-only">${ENDERECO.mapaVazio}</p>`));
});

test("GC-T614-4: com rua (o pino desenhado) e sem mapa, o mesmo estado declarado", () => {
  const html = renderToStaticMarkup(h(EnderecoVista, { valores: { ...vazios, rua: "Rua A" }, comPino: true }));
  assert.match(caixa(html), /<p role="status" class="sr-only">/);
});

test("GC-T614-5: com o mapa montado, a caixa não repete o estado (o mapa tem o seu aviso)", () => {
  const html = renderToStaticMarkup(h(EnderecoVista, { valores: vazios, comPino: true, mapa: h("div", { "data-testid": "mapa-falso" }) }));
  assert.doesNotMatch(caixa(html), /role="status"/);
});

test("GC-T614-6: o texto do estado é uma frase com conteúdo", () => {
  assert.equal(typeof ENDERECO.mapaVazio, "string");
  assert.ok(ENDERECO.mapaVazio.trim().length > 10);
});
