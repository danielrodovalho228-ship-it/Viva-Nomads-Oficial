/*
  E1363 (lote institucional da superfície 10): no fim de cada guia, o link que leva a /para-proprietarios chama-se
  "Para proprietários", o mesmo nome do menu do topo e do rodapé para o mesmo destino (L-072). "Anunciar meu imóvel"
  fica para os botões que levam ao cadastro.
  Roda: node --test "src/app/(public)/guias/[slug]/e1363-para-proprietarios.test.ts"
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pagina = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const constantes = readFileSync(new URL("../../../../lib/constants.ts", import.meta.url), "utf8");

test("E1363: o link do fim do guia para /para-proprietarios diz \"Para proprietários\"", () => {
  assert.match(
    pagina,
    /<Link href="\/para-proprietarios" className="inline-flex min-h-11 items-center font-semibold text-forest underline" data-testid="guia-cta-anunciar">Para proprietários<\/Link>/,
  );
  assert.doesNotMatch(pagina, /Anunciar o meu imóvel|Anunciar meu imóvel/);
});

test("E1363: é o mesmo nome do menu do topo para o mesmo destino", () => {
  assert.match(constantes, /\{ href: "\/para-proprietarios", label: "Para proprietários" \}/);
});
