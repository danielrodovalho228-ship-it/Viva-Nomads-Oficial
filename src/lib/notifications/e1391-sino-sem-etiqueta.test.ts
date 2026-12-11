/*
  E1391 (lote 1, defeito 7) — o aviso do sino trazia a etiqueta "Normal": a prioridade interna, sem sentido para quem lê.
  A etiqueta da prioridade normal não aparece ao utilizador, no sino nem em "Ver todas" (o mesmo SeloPrioridade).
  Roda: node --test src/lib/notifications/e1391-sino-sem-etiqueta.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { seloDePrioridadeVisivel } from "./sino.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

test("D7: a prioridade normal não tem etiqueta à vista; crítico e urgente mantêm a sua", () => {
  assert.equal(seloDePrioridadeVisivel("normal"), false);
  assert.equal(seloDePrioridadeVisivel("urgente"), true);
  assert.equal(seloDePrioridadeVisivel("critico"), true);
});

test("D7: o SeloPrioridade (sino e lista) não pinta nada quando a etiqueta não é visível", () => {
  const src = fonteSemComentarios(readFileSync(new URL("../../components/painel/sino-avisos.tsx", import.meta.url), "utf8"));
  const selo = src.slice(src.indexOf("export function SeloPrioridade"), src.indexOf("function quando("));
  assert.match(selo, /if \(!seloDePrioridadeVisivel\(prioridade\)\) return null;/);
});
