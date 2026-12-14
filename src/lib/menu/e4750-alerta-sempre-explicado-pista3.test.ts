/*
  Pista 3, mordida do #4750 (14/12/2026). O mutante R3 voltava a pôr a frase do alerta atrás do alerta ligado
  ({b.alertaAtivo && (<p data-testid="alerta-busca-explica">…</p>)}) e nenhum teste unitário caía: o P9 e o D9 procuram o
  <p> e a antiga "const explica", não a condição à volta. É o defeito exacto que a prova das 18h apanhou ("Alerta
  desligado" sem texto). Esta trava exige que, entre o botão do alerta e a frase, não haja nenhuma condição.
  Roda: node --test src/lib/menu/e4750-alerta-sempre-explicado-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const lista = () => fonteSemComentarios(readFileSync(new URL("../../components/busca/lista-buscas-salvas.tsx", import.meta.url), "utf8"));

test("a frase do alerta não fica atrás de nenhuma condição (ligado ou desligado, aparece sempre)", () => {
  const s = lista();
  const frase = s.indexOf('<p data-testid="alerta-busca-explica"');
  assert.ok(frase > 0, "a frase existe");
  const antes = s.slice(s.lastIndexOf("</button>", frase) + "</button>".length, frase);
  assert.match(antes, /^\s*$/, `nada entre o último botão e a frase; achou: ${JSON.stringify(antes.trim())}`);
  const depois = s.slice(frase, s.indexOf("</Panel>", frase));
  assert.match(depois, /<\/p>\s*$/, "a frase fecha e o painel fecha logo a seguir, sem ')}' de condição");
});
