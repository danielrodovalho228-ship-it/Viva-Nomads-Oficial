/*
  E1494 (14/12) — Conta › Privacidade: cada um dos três interruptores mostra o estado por escrito (Ligado/Desligado),
  ao lado da chave, e o texto muda com ela. O conjunto de interruptores fica como está (a passada de conformidade da
  Pista 4 julga).
  Roda: node --test --experimental-strip-types src/lib/conta/e1494-privacidade.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { CHAVES_PRIVACIDADE, estadoEscrito } from "./tela-privacidade.ts";

const tela = fonteSemComentarios(readFileSync(new URL("../../components/account/tela-privacidade.tsx", import.meta.url), "utf8"));

test("PV-1: o estado por escrito", () => {
  assert.equal(estadoEscrito(true), "Ligado");
  assert.equal(estadoEscrito(false), "Desligado");
});

test("PV-2: a tela escreve o estado de cada chave, ao lado dela, a partir do mesmo valor", () => {
  assert.match(tela, /data-testid=\{`privacidade-\$\{c\.chave\}-estado`\}[^>]*>\s*\{estadoEscrito\(p\[c\.chave\]\)\}/);
  assert.match(tela, /<Switch checked=\{p\[c\.chave\]\}/);
  assert.equal(CHAVES_PRIVACIDADE.length, 3, "o conjunto de interruptores fica como está");
});
