/*
  E2408 — os cartões do prazo (CamposPrazo), os mesmos no assistente e no editor do anúncio publicado: desenha o .tsx real
  e mede que só há cartões de 30/60/90/180 (mínima) e 90/180 (máxima), nenhum campo de número, e que cada clique grava
  o valor do cartão. Roda: node --test src/components/anuncio/e2408-campos-prazo.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("../cadastro-v2/render-harness/loader.mjs", import.meta.url);
register("../cadastro-v2/render-harness/espiao-jsx.mjs", import.meta.url);

const { CamposPrazo } = await import("./campos-prazo.tsx");

function desenhar(minPeriod: string, maxPeriod: string) {
  const chamadas: [string, string][] = [];
  const espiao = new Map<string, Record<string, unknown>>();
  (globalThis as { __espiaoJsx?: unknown }).__espiaoJsx = espiao;
  const html = renderToStaticMarkup(
    h(CamposPrazo, {
      minPeriod,
      setMinPeriod: (v: string) => chamadas.push(["min", v]),
      maxPeriod,
      setMaxPeriod: (v: string) => chamadas.push(["max", v]),
    }),
  );
  (globalThis as { __espiaoJsx?: unknown }).__espiaoJsx = undefined;
  return { html, espiao, chamadas };
}

test("só os cartões de 30 a 180 dias; nenhum campo de número", () => {
  const { html } = desenhar("30", "180");
  const testids = [...html.matchAll(/data-testid="(duracao-m(?:in|ax)ima-\d+)"/g)].map((m) => m[1]);
  assert.deepEqual(testids, ["duracao-minima-30", "duracao-minima-60", "duracao-minima-90", "duracao-minima-180", "duracao-maxima-90", "duracao-maxima-180"]);
  assert.doesNotMatch(html, /<input/);
  assert.doesNotMatch(html, /\b(7|365) dias/);
  assert.match(html, /aria-label="Duração mínima"/);
  assert.match(html, /aria-label="Duração máxima"/);
});

test("cada cartão grava o seu valor; o marcado é o do estado", () => {
  const { espiao, chamadas } = desenhar("60", "90");
  for (const d of ["30", "60", "90", "180"]) (espiao.get(`duracao-minima-${d}`)?.onClick as () => void)();
  for (const d of ["90", "180"]) (espiao.get(`duracao-maxima-${d}`)?.onClick as () => void)();
  assert.deepEqual(chamadas, [["min", "30"], ["min", "60"], ["min", "90"], ["min", "180"], ["max", "90"], ["max", "180"]]);
  assert.equal(espiao.get("duracao-minima-60")?.on, true);
  assert.equal(espiao.get("duracao-minima-30")?.on, false);
  assert.equal(espiao.get("duracao-maxima-90")?.on, true);
  assert.equal(espiao.get("duracao-maxima-180")?.on, false);
});

test("um prazo antigo fora dos cartões (ex.: 7) não fica marcado: o dono escolhe um cartão", () => {
  const { espiao } = desenhar("7", "365");
  for (const id of ["duracao-minima-30", "duracao-minima-60", "duracao-minima-90", "duracao-minima-180", "duracao-maxima-90", "duracao-maxima-180"]) {
    assert.equal(espiao.get(id)?.on, false, id);
  }
});
