/*
  Auditoria anti-"cara de IA" (04/12, ordem do Gerente, item 1): trava global da rolagem horizontal. O html e o body
  cortam o excesso lateral com overflow-x: clip — clip, nunca hidden: hidden no html e no body transforma o body em
  contêiner de rolagem (o WebView do Android trava a página e o position: sticky deixa de colar). Valia só no modo app
  (html[data-app]); passa a valer no site todo.
  Roda: node --test src/lib/estilo/rolagem-horizontal-global.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const css = fonteSemComentarios(readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8"));

/** Os blocos de regra "seletores { corpo }" de primeiro nível do CSS. */
const regras = [...css.matchAll(/(^|\n)([^{}@\n][^{}]*?)\{([^{}]*)\}/g)].map((m) => ({ seletores: m[2].split(",").map((s) => s.trim()), corpo: m[3] }));

test("html e body (sem condição de modo) cortam a rolagem horizontal com overflow-x: clip", () => {
  for (const alvo of ["html", "body"]) {
    const r = regras.find((x) => x.seletores.includes(alvo) && /overflow-x:\s*clip\s*;/.test(x.corpo));
    assert.ok(r, `falta "${alvo} { overflow-x: clip; }" no CSS global`);
  }
});

test("nunca overflow-x: hidden no html nem no body (trava a página no WebView e solta o sticky)", () => {
  for (const r of regras) {
    if (r.seletores.some((s) => /^(html(\[[^\]]*\])?|html(\[[^\]]*\])? body|body)$/.test(s))) {
      assert.doesNotMatch(r.corpo, /overflow(-x)?:\s*hidden/, r.seletores.join(", "));
    }
  }
});
