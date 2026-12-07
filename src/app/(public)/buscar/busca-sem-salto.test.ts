/*
  Estabilidade da /buscar (02/11, Pista A): a coluna do mapa era decidida pelo matchMedia (só no navegador) — no 1º
  desenho a lista ocupava 100% e encolhia para 58% quando o mapa entrava (layout shift 0,30 a 1280 px; o limite bom é
  0,1). Agora a coluna é reservada pelo CSS (lg:) desde o 1º desenho; o mapa continua carregando só no computador.
  Roda: npm test
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("./search-client.tsx", import.meta.url), "utf8");

test("a largura da lista e a coluna do mapa vêm do CSS, não do matchMedia", () => {
  // F4 (06/12): o lado a lado (58/42) é o padrão do computador; a tela inteira do mapa esconde a lista.
  assert.match(src, /className=\{cn\("min-w-0 lg:py-4", mapaInteiro \? "lg:hidden" : "lg:block lg:w-\[58%\]", mapaNoCelular && "hidden"\)\}/);
  assert.match(src, /"relative lg:sticky lg:top-18 lg:block lg:h-\[calc\(100vh-4\.5rem\)\] lg:shrink-0 lg:bg-surface-2",/);
  assert.match(src, /mapaNoCelular \? "block h-\[28svh\] w-full overflow-hidden rounded-xl" : "hidden",/);
  assert.doesNotMatch(src, /comMapa && \w+ \? "lg:w-\[58%\]"/);
  // O componente pesado do mapa segue só no computador (sempre) ou no celular com a vista do mapa aberta.
  assert.match(src, /\{\(comMapa \|\| mapaNoCelular\) && \(\n\s*<SearchMap/);
});
