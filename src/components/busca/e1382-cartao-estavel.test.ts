import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { criarAncoraDoRato } from "./previa-ancora.ts";

/**
 * E1382 — o cartão do mapa trocava de imóvel com o rato parado: o autoPan do cartão desloca o mapa, o pin sai de
 * baixo do rato e o Chrome dispara mouseout/mouseover verdadeiros com as MESMAS coordenadas. Cura: o cartão guarda
 * o ponto do rato que o abriu; entrada/saída de pin nesse mesmo ponto é o mapa a mexer-se, não a pessoa — ignora-se.
 */
const P = { clientX: 1042, clientY: 755 };

test("sem cartão aberto, nada é ignorado (a primeira entrada abre)", () => {
  const a = criarAncoraDoRato();
  assert.equal(a.parado(P), false);
});

test("cartão aberto: evento no mesmo ponto do rato é ignorado (mapa mexeu, rato não)", () => {
  const a = criarAncoraDoRato();
  a.abrir(P);
  assert.equal(a.parado({ clientX: 1042, clientY: 755 }), true);
});

test("cartão aberto: o rato mexido de facto (x ou y diferente) não é ignorado", () => {
  const a = criarAncoraDoRato();
  a.abrir(P);
  assert.equal(a.parado({ clientX: 1043, clientY: 755 }), false);
  assert.equal(a.parado({ clientX: 1042, clientY: 754 }), false);
});

test("fechado o cartão, a âncora solta-se", () => {
  const a = criarAncoraDoRato();
  a.abrir(P);
  a.soltar();
  assert.equal(a.parado(P), false);
});

test("abrir sem evento (sem coordenadas) não ancora nem ignora nada", () => {
  const a = criarAncoraDoRato();
  a.abrir(undefined);
  assert.equal(a.parado(P), false);
  a.abrir(P);
  assert.equal(a.parado(undefined), false);
  // reabrir sem coordenadas apaga a âncora anterior (não herda o ponto de outro cartão)
  a.abrir(undefined);
  assert.equal(a.parado(P), false);
});

test("nova abertura troca a âncora pelo novo ponto", () => {
  const a = criarAncoraDoRato();
  a.abrir(P);
  a.abrir({ clientX: 10, clientY: 20 });
  assert.equal(a.parado(P), false);
  assert.equal(a.parado({ clientX: 10, clientY: 20 }), true);
});

const hook = readFileSync(new URL("./previa-hover.ts", import.meta.url), "utf8");
test("o hook usa a âncora: abre ancorando, solta ao fechar e ao limpar", () => {
  assert.match(hook, /entrarPin: \(pid: string, e\?: PontoDoRato\) => \{\s*if \(!temHoverDeVerdade\(\)\) return;\s*cancelar\(\);\s*setId\(pid\);\s*ancora\.abrir\(e\);/);
  assert.match(hook, /setTimeout\(\(\) => \{\s*ancora\.soltar\(\);\s*setId\(null\);/);
  assert.match(hook, /limpar: \(\) => \{\s*cancelar\(\);\s*ancora\.soltar\(\);/);
  assert.match(hook, /ratoParado: \(e\?: PontoDoRato\) => ancora\.parado\(e\)/);
});

const mapa = readFileSync(new URL("../search-map.tsx", import.meta.url), "utf8");
test("Mapbox e Leaflet: os listeners do pin ignoram o evento com o rato parado, antes do destaque e do cartão", () => {
  const ent = /addEventListener\("mouseenter", \(e\) => \{\s*if \(previaRef\.current\.ratoParado\(e\)\) return; \/\/ E1382\s*onHoverRef\.current\(p\.id\);\s*previaRef\.current\.entrarPin\(p\.id, e\);/g;
  const sai = /addEventListener\("mouseleave", \(e\) => \{\s*if \(previaRef\.current\.ratoParado\(e\)\) return; \/\/ E1382\s*onHoverRef\.current\(null\);\s*previaRef\.current\.sair\(\);/g;
  assert.equal(mapa.match(ent)?.length, 2);
  assert.equal(mapa.match(sai)?.length, 2);
});
