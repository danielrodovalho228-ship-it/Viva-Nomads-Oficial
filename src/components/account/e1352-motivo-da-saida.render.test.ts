/*
  E1352 (E1349-b, ORDEM-DUET-2011) — a tela do motivo, desenhada de verdade (o .tsx real no harness do E1345):
   • o título e os 8 botões de um toque, todos visíveis, nenhum selecionado; nenhum campo de texto;
   • o selecionado marca aria-pressed="true" (um só);
   • na tela do apagar a conta, o bloco entra junto das listas, sem passo novo e sem botão escondido; o botão de apagar
     não muda; o motivo segue para a ação.
  Roda: node --test src/components/account/e1352-motivo-da-saida.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";
import { MOTIVOS_APAGAR, TITULO_MOTIVO } from "../../lib/conta/motivo-apagar.ts";

register("../property/e1345-render-harness/loader.mjs", import.meta.url);
const { MotivoDaSaida } = await import("./motivo-da-saida.tsx");

const ESCONDE = /(?:^|\s)(sr-only|hidden|invisible|opacity-0|text-transparent|h-0|w-0|size-0|scale-0)(?=\s|$)/;
const semEsconder = (html: string) => {
  for (const m of html.matchAll(/class="([^"]*)"/g)) assert.doesNotMatch(m[1], ESCONDE, m[1]);
  assert.doesNotMatch(html, /\shidden(?:=|\s|>)|display:\s*none|visibility:\s*hidden|aria-hidden="true"/);
};
const botoes = (html: string) => [...html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)].map((m) => ({ attrs: m[1], texto: m[2] }));

test("R1 — o título e os 8 botões, visíveis, nenhum selecionado; nenhum campo de texto", () => {
  const html = renderToStaticMarkup(h(MotivoDaSaida, { valor: null, aoMudar: () => undefined }));
  assert.ok(html.includes(TITULO_MOTIVO), html);
  const b = botoes(html);
  assert.deepEqual(b.map((x) => x.texto), MOTIVOS_APAGAR.map((m) => m.rotulo));
  for (const x of b) {
    assert.match(x.attrs, /type="button"/);
    assert.match(x.attrs, /aria-pressed="false"/);
    assert.doesNotMatch(x.attrs, /disabled/);
  }
  assert.doesNotMatch(html, /<input|<textarea|<select|contenteditable/);
  semEsconder(html);
});

test("R2 — o selecionado marca aria-pressed=true, só ele", () => {
  const html = renderToStaticMarkup(h(MotivoDaSaida, { valor: "outro", aoMudar: () => undefined }));
  const marcados = botoes(html).filter((x) => /aria-pressed="true"/.test(x.attrs));
  assert.deepEqual(marcados.map((x) => x.texto), ["Outro"]);
});

test("R3 — na tela do apagar: junto das listas, sem passo novo, sem botão escondido, o botão de apagar igual", () => {
  const s = fonteSemComentarios(readFileSync("src/components/account/apagar-conta.tsx", "utf8"));
  const pode = s.indexOf('s.estado === "pode" && !itens');
  const codigo = s.indexOf("Para confirmar, enviamos um código novo");
  const motivo = s.indexOf("<MotivoDaSaida");
  const enviado = s.indexOf("{enviado && (");
  assert.ok(pode > 0 && motivo > pode && motivo < codigo && motivo < enviado, `${pode} ${motivo} ${codigo} ${enviado}`);
  assert.equal((s.match(/<MotivoDaSaida/g) ?? []).length, 1);
  assert.match(s, /<MotivoDaSaida valor=\{motivo\} aoMudar=\{setMotivo\} \/>/);
  // Sem passo novo: os mesmos dois botões da tela (o código e o apagar) e a mesma porta do "enviado".
  assert.equal((s.match(/<Button\b/g) ?? []).length, 2);
  assert.equal((s.match(/\{enviado && \(/g) ?? []).length, 1);
  assert.match(
    s.replace(/\s+/g, " "),
    /<Button variant="destructive" size="lg" onClick=\{\(\) => void confirmar\(\)\} disabled=\{apagando\} data-testid="apagar-confirmar"> Apagar minha conta <\/Button>/,
  );
  assert.match(s, /apagarMinhaConta\(\{ palavra, codigo, motivo \}\)/);
  // Reforço depois do vermelho (mutante M7): o estado do motivo começa vazio (nada selecionado).
  assert.match(s, /const \[motivo, setMotivo\] = useState<string \| null>\(null\);/);
});
