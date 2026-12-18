/*
  §29, fatia 1 — "A sua chegada" desenhada (ChegadaEstadia REAL): a ordem do mockup (voltar, título, contexto, endereço
  com Waze e Google Maps, como entrar, ao chegar com o negrito, o botão), as ligações noutra aba para a navegação, e o
  estado fechado sem nenhum dado. No protótipo, nada navega.
  Roda: node --test src/components/estadia/chegada-estadia.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("../cadastro-v2/render-harness/loader.mjs", import.meta.url);

const { ChegadaEstadia } = await import("./chegada-estadia.tsx");
const { vistaDaChegada } = await import("../../lib/estadia/chegada-tela.ts");
const { ENSAIO_TELA1, AGORA_TELA1 } = await import("../../lib/estadia/tela1-ensaio.ts");

const texto = (html: string) => html.replace(/<[^>]+>/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean);

test("a ordem do mockup, com os textos da vista", () => {
  const html = renderToStaticMarkup(h(ChegadaEstadia, { vista: vistaDaChegada(ENSAIO_TELA1, AGORA_TELA1)! }));
  assert.deepEqual(texto(html), [
    "← Voltar",
    "A sua chegada",
    "Casa 3 quartos, Tibery · Entrada em 10/12, a partir das 14:00",
    "Endereço completo",
    "Rua das Palmeiras, 1234 · Tibery, Uberlândia (MG)",
    "O endereço exato só aparece depois que o contrato é assinado pelas duas partes. Antes, a página do anúncio mostra só a zona.",
    "Waze",
    "Google Maps",
    "Como entrar",
    "Fechadura com código. O código está com o proprietário e chega pelas Mensagens.",
    "Ao chegar",
    "Faça a",
    "vistoria de entrada em até 48 horas",
    ". É ela que registra como o imóvel estava quando você entrou.",
    "Ir para a vistoria de entrada",
  ]);
  assert.match(html, /<b class="font-\[700\]">vistoria de entrada em até 48 horas<\/b>/);
  assert.match(html, /href="https:\/\/waze\.com\/ul\?q=[^"]+&amp;navigate=yes" target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /href="\/dashboard\/estadia\/[0-9a-f-]+\/conferencia\/entrada"/);
  assert.equal((html.match(/<svg/g) ?? []).length, 2, "um símbolo em cada botão de navegação");
});

test("no protótipo, nenhuma ligação navega", () => {
  const html = renderToStaticMarkup(h(ChegadaEstadia, { vista: vistaDaChegada(ENSAIO_TELA1, AGORA_TELA1)!, prototipo: true }));
  assert.doesNotMatch(html, /<a /);
});

test("fechada: só o aviso, sem endereço, botões nem vistoria", () => {
  const html = renderToStaticMarkup(h(ChegadaEstadia, { vista: vistaDaChegada({ ...ENSAIO_TELA1, assinadoPorAmbos: false }, AGORA_TELA1)! }));
  assert.match(html, /data-estado="fechada"/);
  assert.match(html, /A sua chegada abre quando o contrato estiver assinado pelas duas partes\./);
  assert.doesNotMatch(html, /Palmeiras|Waze|Google Maps|vistoria/);
});

test("sem ao chegar (fora do prazo), sem o botão e sem o título 'Ao chegar'", () => {
  const html = renderToStaticMarkup(h(ChegadaEstadia, { vista: vistaDaChegada({ ...ENSAIO_TELA1, prazoEntradaEm: null }, AGORA_TELA1)! }));
  assert.doesNotMatch(html, /Ao chegar|Ir para a vistoria/);
  assert.match(html, /Como entrar/);
});
