import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

/* Vistoria guiada (ponte do site) — mordida da Pista 3: o pedido só se desenha DENTRO do app (sobreviventes V8, V9, V12). */
const fonte = fonteSemComentarios(readFileSync(new URL("./abrir-vistoria-no-app.tsx", import.meta.url), "utf8"));

test("P3-1 — fora do app (sem <html data-app=\"1\"> ou sem a casca com postMessage) nada aparece", () => {
  assert.match(fonte, /const \[noApp, setNoApp\] = useState\(false\);/, "nasce fora do app");
  assert.match(
    fonte,
    /setNoApp\(document\.documentElement\.getAttribute\("data-app"\) === "1" && typeof casca\?\.postMessage === "function"\);/,
    "as duas condições, juntas",
  );
  assert.match(fonte, /if \(!noApp\) return null;/);
  assert.equal(fonte.split("setNoApp(").length, 2, "um só sítio liga o pedido");
});
