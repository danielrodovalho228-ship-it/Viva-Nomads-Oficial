/*
  E1436 (fatia 1) — prova de RENDERIZAÇÃO da etapa 9, "Documentos e confiança" (DocumentosVista): os blocos que saíram da
  revisão, na ordem do mockup e1436 (o documento do imóvel, a identidade, quem opera, as declarações), com os testids de
  antes; o documento sem um segundo título por cima do cartão (o cartão já o diz); quem opera nasce por responder (W-3).
  Roda: node --test src/components/cadastro-v2/e1436-documentos.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { DocumentosVista } = await import("./etapa-revisao.tsx");
const { REVISAO } = await import("../../lib/prototipos/cadastro/textos.ts");
const { OPERACOES } = await import("../../lib/anuncio/operacao.ts");

const nada = () => {};
const base = {
  documento: h("div", { "data-testid": "doc-imovel" }, "Documento do imóvel"),
  identidade: { titulo: "Identidade", texto: "Verificar a sua identidade é opcional e não impede a publicação." },
  operacoes: OPERACOES.map((o) => ({ valor: o.valor, rotulo: o.rotulo })),
  operacao: null,
  aoOperacao: nada,
  declaracoes: [{ chave: "iptu", rotulo: "O IPTU do imóvel está em dia.", marcada: false, aoMudar: nada }],
};

test("a etapa 9: documento → identidade → quem opera → declarações, com os testids de antes", () => {
  const html = renderToStaticMarkup(h(DocumentosVista, base));
  assert.match(html, /^<div class="grid gap-8" data-testid="v2-documentos">/);
  const ordem = ["v2-documentos-imovel", "doc-imovel", "v2-identidade-revisao", "v2-revisao-operacao", "v2-revisao-declaracoes"].map((t) => html.indexOf(t));
  assert.ok(ordem.every((i) => i > 0), JSON.stringify(ordem));
  assert.deepEqual([...ordem].sort((a, b) => a - b), ordem);
});

test("o documento não ganha um segundo título: a secção só o nomeia para o leitor de ecrã", () => {
  const html = renderToStaticMarkup(h(DocumentosVista, base));
  assert.match(html, new RegExp(`<section aria-label="${REVISAO.documentoImovel}" data-testid="v2-documentos-imovel"><div data-testid="doc-imovel">`));
  assert.equal((html.match(/Documento do imóvel/g) ?? []).length, 2, "o nome da secção (aria-label) e o título do próprio cartão");
});

test("W-3: quem opera nasce por responder; escolhido, só ele marcado", () => {
  const marcado = (html: string, v: string) => new RegExp(`<input type="radio"[^>]* checked=""[^>]* value="${v}"`).test(html);
  const vazio = renderToStaticMarkup(h(DocumentosVista, base));
  for (const o of OPERACOES) assert.ok(!marcado(vazio, o.valor), o.valor);
  const um = renderToStaticMarkup(h(DocumentosVista, { ...base, operacao: "managed" }));
  assert.deepEqual(OPERACOES.filter((o) => marcado(um, o.valor)).map((o) => o.valor), ["managed"]);
});
