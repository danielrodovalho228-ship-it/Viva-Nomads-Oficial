/**
 * F4/F5 — mapa aberto da /buscar, contra os mockups busca-mapa-desktop e busca-mapa-mobile (06/12, aprovados pela
 * regra do Daniel). Decisões do Gerente (06/12): no computador o lado a lado continua o padrão com a pílula Mapa vazia;
 * a pílula abre a tela inteira do mapa (preenchida) e "Voltar à lista" volta ao lado a lado. No celular, o mapa fica
 * em cima, a folha de cartões por baixo (o imóvel do pin tocado primeiro) e o botão "Lista" volta; a barra de abas é a
 * que já existe; a pega da folha é só desenho. `npm test`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cartoesDaFolha } from "./folha-mapa.ts";
import { alturaDoMapaInteiro } from "./mapa-inteiro.ts";

const busca = readFileSync(new URL("../../app/(public)/buscar/search-client.tsx", import.meta.url), "utf8");
const mapa = readFileSync(new URL("../search-map.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
const inteiro = readFileSync(new URL("./mapa-inteiro.ts", import.meta.url), "utf8");
const mapbox = mapa.slice(mapa.indexOf("function SearchMapbox"), mapa.indexOf("function SearchMapLeaflet"));
const leaflet = mapa.slice(mapa.indexOf("function SearchMapLeaflet"));

const classes = (s: string) => s.trim().split(/\s+/).sort();
const bloco = (src: string, testid: string) => {
  const i = src.indexOf(`data-testid="${testid}"`);
  assert.ok(i > 0, `falta ${testid}`);
  const ini = src.lastIndexOf("<", i);
  return src.slice(ini, src.indexOf(">", i) + 1);
};

test("F4-1: no computador a pílula Mapa mostra e alterna a tela inteira; no celular, a vista do mapa", () => {
  assert.match(busca, /const \[mapaInteiro, setMapaInteiro\] = useState\(false\);/);
  assert.match(busca, /const \[mapaNoCelular, setMapaNoCelular\] = useState\(false\);/);
  assert.match(busca, /mapa=\{comMapa \? mapaInteiro : mapaNoCelular\}/);
  assert.match(busca, /onMapa=\{\(\) => \(comMapa \? setMapaInteiro\(\(v\) => !v\) : setMapaNoCelular\(\(v\) => !v\)\)\}/);
});

test("F4-2: com a tela inteira, a lista sai e o mapa ocupa a largura; sem ela, o lado a lado 58/42", () => {
  assert.match(busca, /"min-w-0 lg:py-4", mapaInteiro \? "lg:hidden" : "lg:block lg:w-\[58%\]", mapaNoCelular && "hidden"/);
  assert.match(busca, /mapaInteiro \? "lg:relative lg:top-0 lg:w-full" : "lg:w-\[42%\]",/);
});

test("F4-6: a tela inteira vai do topo do mapa ao fim da janela (Voltar à lista e zoom sempre à vista)", () => {
  assert.match(busca, /const \[refMapaInteiro, alturaMapaInteiro\] = useAlturaMapaInteiro\(comMapa && mapaInteiro\);/);
  assert.match(busca, /data-testid="busca-mapa"\n\s*ref=\{refMapaInteiro\}/);
  assert.match(busca, /style=\{alturaMapaInteiro \? \{ height: alturaMapaInteiro \} : undefined\}/);
  assert.equal(alturaDoMapaInteiro(257, 900), 619);
  assert.equal(alturaDoMapaInteiro(257.4, 900), 619);
  assert.equal(alturaDoMapaInteiro(700, 900), 320, "piso de 320 px em janela baixa");
  assert.equal(alturaDoMapaInteiro(100, 1000, 0), 900);
  assert.match(inteiro, /const medir = \(\) => setAltura\(alturaDoMapaInteiro\(painel\.getBoundingClientRect\(\)\.top \+ window\.scrollY, window\.innerHeight\)\);/);
  assert.match(inteiro, /if \(!ativo \|\| !painel\) return;/);
  assert.match(inteiro, /ro\.observe\(painel\);\s*window\.addEventListener\("resize", medir\);/);
  assert.match(inteiro, /return \[setPainel, ativo \? altura : null\];/);
});

test("F4-3: 'Voltar à lista' só na tela inteira, no canto de baixo à esquerda, sobre o mapa, e volta ao lado a lado", () => {
  const b = bloco(busca, "voltar-lista-mapa");
  const m = b.match(/className="([^"]+)"/);
  assert.ok(m);
  assert.deepEqual(
    classes(m[1]),
    classes("absolute bottom-6 left-6 z-[500] hidden min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink shadow-flutuante hover:border-ink lg:inline-flex")
  );
  assert.match(b, /onClick=\{\(\) => setMapaInteiro\(false\)\}/);
  assert.match(busca, /\{mapaInteiro && \(\n\s*<button[^>]*?\n[^]*?data-testid="voltar-lista-mapa"/);
  assert.match(busca, /<MapPin className="h-4 w-4" aria-hidden \/> Voltar à lista/);
});

test("F4-4: zoom +/− no canto de baixo à direita nos dois mapas", () => {
  assert.match(leaflet, /L\.control\.zoom\(\{ position: "bottomright" \}\)/);
  assert.match(mapbox, /new mapboxgl\.NavigationControl\(\{ showCompass: false \}\), "bottom-right"/);
  assert.doesNotMatch(mapa, /"topright"|"top-right"/);
});

test("F4-5: pinos de preço verdes; o selecionado/realçado fica branco com contorno verde", () => {
  assert.match(
    mapa,
    /cn\(PIN_BASE, active \? "z-20 bg-white text-forest ring-2 ring-forest" : "z-10 bg-forest text-white ring-1 ring-forest hover:ring-ink"\)/
  );
});

test("F5-1: no celular o mapa fica em cima (45% da tela), com cantos arredondados", () => {
  assert.match(busca, /mapaNoCelular \? "block h-\[45svh\] w-full overflow-hidden rounded-xl" : "hidden",/);
});

test("F5-2: a folha de cartões fica por baixo do mapa, só no celular, e começa pelo imóvel do pin tocado", () => {
  const b = bloco(busca, "folha-mapa");
  const m = b.match(/className="([^"]+)"/);
  assert.ok(m);
  assert.deepEqual(classes(m[1]), classes("mt-3 rounded-t-xl bg-white px-4 pb-(--folga-flutuante-celular) pt-3 lg:hidden"));
  assert.match(busca, /\{mapaNoCelular && \(\n\s*<section data-testid="folha-mapa"/);
  assert.match(busca, /cartoesDaFolha\(results, selecionadoId\)\.map\(\(p\) => \(\n\s*<li key=\{p\.id\} data-testid="cartao-folha-mapa" data-id=\{p\.id\}>/);
  // A pega é só desenho (sem arrastar).
  assert.match(busca, /<div aria-hidden className="mx-auto mb-4 h-1\.5 w-12 rounded-full bg-line" \/>/);
});

test("F5-3: cartoesDaFolha — o selecionado primeiro, os outros na ordem; sem seleção (ou id fora da lista), a lista igual", () => {
  const l = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.deepEqual(cartoesDaFolha(l, "c").map((p) => p.id), ["c", "a", "b"]);
  assert.deepEqual(cartoesDaFolha(l, "b").map((p) => p.id), ["b", "a", "c"]);
  assert.deepEqual(cartoesDaFolha(l, "a").map((p) => p.id), ["a", "b", "c"]);
  assert.deepEqual(cartoesDaFolha(l, null).map((p) => p.id), ["a", "b", "c"]);
  assert.deepEqual(cartoesDaFolha(l, "x").map((p) => p.id), ["a", "b", "c"]);
  assert.notEqual(cartoesDaFolha(l, null), l, "cópia, não a mesma lista");
});

test("F5-4: o botão 'Lista' (verde, flutuante) volta à lista e fica acima da barra de abas", () => {
  const b = bloco(busca, "botao-lista-mapa");
  assert.match(b, /variant="flutuante"/);
  assert.match(b, /onClick=\{\(\) => setMapaNoCelular\(false\)\}/);
  const m = b.match(/className="([^"]+)"/);
  assert.ok(m);
  assert.deepEqual(classes(m[1]), classes("vn-lista-mapa fixed left-1/2 z-30 -translate-x-1/2 gap-2 bg-forest font-semibold hover:bg-night lg:hidden"));
  assert.match(busca, /<List className="h-4 w-4" aria-hidden \/> Lista/);
  assert.match(css, /^\.vn-lista-mapa \{\s*bottom: calc\(var\(--altura-abas\) \+ 1rem \+ env\(safe-area-inset-bottom, 0px\)\);\s*\}/m);
  assert.match(css, /html\[data-app\] \.vn-lista-mapa \{\s*bottom: calc\(var\(--altura-abas\) \+ 1rem/);
});

test("F5-5: no celular o pin tocado só fica destacado (sem cartão por cima do mapa), nos dois mapas", () => {
  assert.match(busca, /semCartao=\{!comMapa\}/);
  for (const m of [mapbox, leaflet]) {
    assert.match(m, /semCartao = false/);
    assert.match(m, /const abertoId = semCartao \? null : \(selectedId \?\? previa\.id\);/);
    assert.match(m, /const destaqueId = abertoId \?\? selectedId;/);
    assert.match(m, /id === activeId \|\| id === destaqueId/);
    assert.match(m, /\}, \[activeId, destaqueId, sig\]\);/);
  }
});
