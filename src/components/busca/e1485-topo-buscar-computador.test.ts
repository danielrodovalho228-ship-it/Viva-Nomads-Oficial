/*
  E1485 — o topo da /buscar no computador. A fileira de filtros ocupava só metade da linha: a barra de busca tinha
  largura fixa (lg:w-[32rem]) e os controles ficavam encostados a ela, sem crescer; e a caixa da fileira reservava, à
  direita, a faixa do botão "Fale com a Viva" (80 px a 1280), que a /buscar não mostra (E95) — a lista e o mapa já a
  dispensam (data-sem-faixa-flutuante). Medido a 1280 px: a fileira acabava em 1176 e o último controle em 1011, com a
  lista e o mapa até 1256; a 1024 px os controles passavam da borda da fileira.
  Cura (só lg+; o celular não muda): a fileira usa a mesma largura da lista e do mapa; a barra de busca cresce e os
  controles ficam inteiros, encostados à direita. E1489 (regra do Daniel): uma busca só na /buscar — esta cura não
  acrescenta nenhuma.
  Roda: node --test src/components/busca/e1485-topo-buscar-computador.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url);
const fonte = (p: string) => fonteSemComentarios(readFileSync(new URL(p, RAIZ), "utf8"));
const BARRA = fonte("src/components/busca/barra-pilulas.tsx");
const BUSCA = fonte("src/app/(public)/buscar/search-client.tsx");

function classesDe(src: string, testid: string): string[] {
  const i = src.indexOf(`data-testid="${testid}"`);
  assert.ok(i > 0, `achei ${testid}`);
  const abre = src.lastIndexOf("<", i);
  const tag = src.slice(abre, src.indexOf(">", i) + 1);
  const m = tag.match(/className="([^"]+)"/);
  assert.ok(m, `${testid} tem className literal`);
  return m[1].split(/\s+/);
}

test("C1 a caixa da fileira de cima dispensa a faixa do botão flutuante, como a lista e o mapa", () => {
  const i = BUSCA.indexOf("<BarraPilulas");
  const caixa = BUSCA.slice(BUSCA.lastIndexOf("<div", i), i);
  assert.match(caixa, /^<div data-sem-faixa-flutuante className="container-page max-sm:px-4 lg:max-w-none lg:px-0 lg:pt-2">/);
});

test("C2 no computador a barra de busca cresce (sem largura fixa) e nunca fica estreita demais", () => {
  const c = classesDe(BARRA, "barra-busca");
  assert.ok(!c.includes("lg:w-[32rem]"), "sem a largura fixa de 32rem");
  for (const k of ["lg:w-auto", "lg:min-w-80", "lg:flex-1"]) assert.ok(c.includes(k), k);
  // O celular não muda: de fora a fora.
  for (const k of ["flex", "w-full", "items-center", "gap-1", "rounded-xl", "bg-white", "p-1", "shadow-flutuante"]) assert.ok(c.includes(k), k);
});

test("C3 no computador os controles ficam inteiros, do tamanho deles, encostados à direita", () => {
  const c = classesDe(BARRA, "linha-controles");
  assert.ok(!c.includes("lg:flex-1"), "os controles não disputam o espaço da barra");
  for (const k of ["lg:w-auto", "lg:flex-none", "lg:justify-end"]) assert.ok(c.includes(k), k);
  for (const k of ["flex", "w-full", "items-center", "gap-2"]) assert.ok(c.includes(k), k);
});

test("C4 E1489: a /buscar continua com uma busca só, a da própria página (a barra abre a folha 'Buscar')", () => {
  assert.equal(BARRA.split('data-testid="barra-abrir"').length - 1, 1);
  assert.equal(BARRA.split("<FolhaBusca").length - 1, 1);
  for (const src of [BARRA, BUSCA]) {
    assert.doesNotMatch(src, /type="search"|role="search"/);
  }
});

test("C5 a prova de ponta a ponta leva a etiqueta @E1485, senão o E2E da prévia (só @criticos + @E<n>) não a corre", () => {
  const spec = readFileSync(new URL("tests/e2e/specs/t9485-e1485-topo-buscar-computador.spec.ts", RAIZ), "utf8");
  const titulos = [...spec.matchAll(/\btest(?:\.describe)?\(\s*[`"]([^`"]+)[`"]/g)].map((m) => m[1]);
  assert.ok(titulos.length > 0, "há títulos de teste");
  assert.ok(titulos.some((t) => /@E1485(?![0-9])/.test(t)), `um título leva @E1485: ${titulos.join(" | ")}`);
});
