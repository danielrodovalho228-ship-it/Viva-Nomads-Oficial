/*
  Pista 3 (mordida do #4672, E1425 fatia 3, 12/12): travas para os mutantes que os testes do PR deixavam vivos.
   P3-U1 cada grupo lido mostra a contagem ao lado do título ("(2)"); o grupo sem leitura não mostra número;
   P3-U2 cada linha tem o alvo de toque de 44 px (min-h-11).
  Roda: node --test src/lib/painel/e4672-pendencias-pista3.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./e1425-harness/loader.mjs", import.meta.url);
const { PendenciasDono } = await import("../../components/painel/pendencias-dono.tsx");

const linha = (id: string) => ({ id, rotulo: "Anúncio pausado", imovel: "Casa", detalhe: "Pausado por você", href: "/dashboard/imoveis" });
const html = renderToStaticMarkup(
  h(PendenciasDono, { pendencias: { estado: "pronto", grupos: { documentos: [], mensagens: null, pausados: [linha("a"), linha("b")] } } }),
);

test("P3-U1 a contagem ao lado do título de cada grupo lido; nenhuma no grupo sem leitura", () => {
  assert.match(html, /Anúncios pausados <span[^>]*>\(2\)<\/span>/);
  // Asserção alterada (conformidade com o mockup de 11/12, #4679): o grupo chama-se "Documentos do imóvel por aprovar".
  assert.match(html, /Documentos do imóvel por aprovar <span[^>]*>\(0\)<\/span>/);
  assert.doesNotMatch(html, /Mensagens por responder <span/);
});

test("P3-U2 cada linha tem o alvo de toque de 44 px", () => {
  const linhas = html.match(/<a[^>]*data-testid="pendencias-linha"[^>]*>/g) ?? [];
  assert.equal(linhas.length, 2);
  for (const l of linhas) assert.match(l, /min-h-11/);
});
