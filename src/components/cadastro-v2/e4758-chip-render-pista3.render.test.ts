/*
  Trava Pista 3 (#4758, divergência 5 do #4699): o chip do celular desenhado de verdade e as bordas de chipDaEtapa.
  Mata os mutantes que sobreviviam na cabeça d0bf15868c:
   H1 (K15–K18)  "visto": o ícone Check e "Etapa completa." para o leitor de ecrã, sem relógio;
                 "relogio": o Clock e "Em análise.", sem visto; sem ícone: data-icone="nenhum", nenhum dos dois.
   H2 (K6)       a revisão nunca conta como completa, mesmo que o índice a dê "feito": continua na contagem.
   H3 (K14)      posição fora da barra (negativa): sem chip.
  Roda: node --test src/components/cadastro-v2/e4758-chip-render-pista3.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { TopoPassos } = await import("./topo-passos.tsx");
const { chipDaEtapa } = await import("../../lib/anuncio/chip-etapa.ts");

const passos = Array.from({ length: 10 }, (_, i) => ({ n: i + 1, nome: `Etapa ${i + 1}`, estado: i === 0 ? "feito" : "falta", faltam: i === 0 ? [] : ["algo"] })) as never;
const chipHtml = (chip: { icone: "visto" | "relogio" | null; texto: string }) => {
  const html = renderToStaticMarkup(h(TopoPassos, { n: 3, passos, texto: "Etapa 3 de 10 · Fotos", chip }));
  const m = html.match(/<p[^>]*data-testid="v2-topo-chip"[^>]*>[\s\S]*?<\/p>/);
  assert.ok(m, html);
  return m[0];
};

test("H1: o chip mostra o ícone certo, com o texto para o leitor de ecrã", () => {
  const visto = chipHtml({ icone: "visto", texto: "Fotos · faltam 7 etapas" });
  assert.match(visto, /data-icone="visto"/);
  assert.match(visto, /<svg data-icone="Check"/);
  assert.doesNotMatch(visto, /<svg data-icone="Clock"/);
  assert.match(visto, /<span class="sr-only">Etapa completa\. <\/span>/);
  assert.doesNotMatch(visto, /Em análise/);

  const relogio = chipHtml({ icone: "relogio", texto: "Fotos a analisar · faltam 7 etapas" });
  assert.match(relogio, /data-icone="relogio"/);
  assert.match(relogio, /<svg data-icone="Clock"/);
  assert.doesNotMatch(relogio, /<svg data-icone="Check"/);
  assert.match(relogio, /<span class="sr-only">Em análise\. <\/span>/);
  assert.doesNotMatch(relogio, /Etapa completa/);

  const nada = chipHtml({ icone: null, texto: "Fotos · faltam 7 etapas" });
  assert.match(nada, /data-icone="nenhum"/);
  assert.doesNotMatch(nada, /<svg|sr-only/);
  assert.match(nada, /<span>Fotos · faltam 7 etapas<\/span>/);
  // Sem chip, nada é desenhado.
  assert.doesNotMatch(renderToStaticMarkup(h(TopoPassos, { n: 3, passos, chip: null })), /v2-topo-chip/);
});

test("H2: a revisão nunca conta como completa", () => {
  const tudoFeito = Array.from({ length: 10 }, (_, j) => ({ estado: j === 3 ? "atual" : "feito", faltam: [] as string[] }));
  assert.deepEqual(chipDaEtapa({ atual: 3, passos: tudoFeito, analiseFotos: "feita" }), { icone: "visto", texto: "Detalhes · falta 1 etapa" });
});

test("H3: posição fora da barra, sem chip", () => {
  const p = Array.from({ length: 10 }, () => ({ estado: "feito", faltam: [] as string[] }));
  assert.equal(chipDaEtapa({ atual: -1, passos: p, analiseFotos: "feita" }), null);
  assert.equal(chipDaEtapa({ atual: 10, passos: p, analiseFotos: "feita" }), null);
});
