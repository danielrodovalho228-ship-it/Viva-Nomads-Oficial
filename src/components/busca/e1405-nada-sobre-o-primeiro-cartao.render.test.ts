/*
  E1405 — achado do Daniel no uso real ("antes" da Pista 3, ordem 2384): na /buscar do celular a pílula flutuante
  "Mapa | N imóveis" tapava o primeiro cartão logo na carga (48 px em produção a 390 × 844, por cima do preço) e, ao rolar,
  o cartão passava por baixo da faixa presa sem nenhuma borda (a barra parecia flutuar em cima dele). Trava nascida vermelha.
  Prova:
   • a regra pura: a pílula esconde-se enquanto cruzar o primeiro cartão e volta assim que ele passa (ou se não há cartão);
   • a pílula REAL: escondida = invisível, sem toque e fora da leitura (aria-hidden), marcada data-escondida;
   • a pílula mede o PRIMEIRO card-resultado e a si mesma, na rolagem e no redimensionar (rAF), e nada mais a esconde;
   • a faixa presa (E780) marca data-presa e ganha a borda de baixo (border-line) só quando está presa — sem sombra: a
     casa tem UMA sombra, a do botão flutuante (globals.css); no computador segue no fluxo.
  Roda: node --test src/components/busca/e1405-nada-sobre-o-primeiro-cartao.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

register("../e1358-harness/loader.mjs", import.meta.url);

const { PilulaMapaFlutuante } = await import("./pilula-mapa-flutuante.tsx");
const { pilulaTapaCartao, faixaEstaPresa } = await import("../../lib/busca/pilula-mapa.ts");

const busca = fonteSemComentarios(readFileSync(new URL("../../app/(public)/buscar/search-client.tsx", import.meta.url), "utf8"));
const pilula = fonteSemComentarios(readFileSync(new URL("./pilula-mapa-flutuante.tsx", import.meta.url), "utf8"));
const classes = (html: string) => (html.match(/class="([^"]+)"/)?.[1] ?? "").split(/\s+/);

// Produção a 390 × 844 (11/12): cartão 1 de 373 a 840; pílula de 724 a 772 → 48 px por cima.
const P = { top: 724, bottom: 772 };

test("E1405-1: a pílula tapa o cartão sempre que as faixas verticais se cruzam (o caso medido em produção)", () => {
  assert.equal(pilulaTapaCartao({ top: 373, bottom: 840 }, P), true, "produção 390 × 844 na carga");
  assert.equal(pilulaTapaCartao({ top: 273, bottom: 640 }, { top: 547, bottom: 595 }), true, "laboratório 390 × 667 na carga");
  assert.equal(pilulaTapaCartao({ top: 700, bottom: 1100 }, P), true, "o cartão a entrar por baixo da pílula");
  assert.equal(pilulaTapaCartao({ top: 730, bottom: 760 }, P), true, "cartão menor que a pílula, por dentro dela");
});

test("E1405-2: livre quando o cartão já passou, ainda não chegou, só encosta, ou não existe", () => {
  assert.equal(pilulaTapaCartao({ top: 200, bottom: 700 }, P), false, "o cartão já passou por cima da pílula");
  assert.equal(pilulaTapaCartao({ top: 200, bottom: 724 }, P), false, "encostado por cima (borda com borda)");
  assert.equal(pilulaTapaCartao({ top: 772, bottom: 1200 }, P), false, "encostado por baixo (borda com borda)");
  assert.equal(pilulaTapaCartao({ top: 900, bottom: 1300 }, P), false, "ainda abaixo da pílula");
  assert.equal(pilulaTapaCartao(null, P), false, "sem cartão (busca vazia ou mapa aberto): nada a tapar");
});

test("E1405-3: a faixa só está presa quando a página rolou e ela encostou no seu topo de prender", () => {
  assert.equal(faixaEstaPresa({ rolagem: 0, topo: 0, topoPreso: 0 }), false, "na carga, mesmo encostada no topo, não está presa");
  assert.equal(faixaEstaPresa({ rolagem: 300, topo: 0, topoPreso: 0 }), true, "celular: presa no topo 0");
  assert.equal(faixaEstaPresa({ rolagem: 300, topo: 72, topoPreso: 72 }), true, "tablet: presa abaixo do topo público");
  assert.equal(faixaEstaPresa({ rolagem: 300, topo: 72.4, topoPreso: 72 }), true, "arredondamento de subpixel");
  assert.equal(faixaEstaPresa({ rolagem: 20, topo: 40, topoPreso: 0 }), false, "rolou pouco: ainda no fluxo, abaixo do topo");
  assert.equal(faixaEstaPresa({ rolagem: 300, topo: 0, topoPreso: Number.NaN }), false, "computador: top auto (lg:static), nunca presa");
});

test("E1405-4: a pílula renderizada nasce à vista e, escondida, fica invisível, sem toque e fora da leitura", () => {
  const vista = renderToStaticMarkup(h(PilulaMapaFlutuante, { n: 15, onAbrir: () => {} }));
  assert.match(vista, /data-escondida="0"/);
  assert.doesNotMatch(vista, /aria-hidden="true"[^>]*data-testid="pilula-mapa-flutuante"/);
  const c = classes(vista);
  for (const k of ["invisible", "pointer-events-none"]) assert.ok(!c.includes(k), `à vista sem ${k}`);
  // A troca: uma condição só decide as três coisas (classe, aria-hidden, data-escondida).
  assert.match(pilula, /data-escondida=\{escondida \? "1" : "0"\}/);
  assert.match(pilula, /aria-hidden=\{escondida \|\| undefined\}/);
  assert.match(pilula, /tabIndex=\{escondida \? -1 : undefined\}/);
  assert.match(pilula, /escondida && "invisible pointer-events-none"/);
});

test("E1405-5: a pílula mede o PRIMEIRO cartão da lista e a si mesma, na rolagem e no redimensionar", () => {
  assert.match(pilula, /document\.querySelector\('\[data-testid="card-resultado"\]'\)/);
  assert.match(pilula, /setEscondida\(pilulaTapaCartao\(cartao \? cartao\.getBoundingClientRect\(\) : null, el\.getBoundingClientRect\(\)\)\)/);
  assert.match(pilula, /window\.addEventListener\("scroll", agendar, \{ passive: true \}\)/);
  assert.match(pilula, /window\.addEventListener\("resize", agendar\)/);
  assert.match(pilula, /requestAnimationFrame\(medir\)/);
  assert.match(pilula, /window\.removeEventListener\("scroll", agendar\)/);
  assert.match(pilula, /window\.removeEventListener\("resize", agendar\)/);
  assert.match(pilula, /cancelAnimationFrame/);
  // Mede de novo quando a lista muda (n) — o primeiro cartão pode ser outro.
  assert.match(pilula, /\}, \[n\]\);/);
});

test("E1405-6: a faixa presa da busca marca data-presa e ganha a borda de baixo só quando presa (no lg segue no fluxo)", () => {
  const i = busca.indexOf('data-testid="busca-topo-fixo"');
  const tag = busca.slice(busca.lastIndexOf("<div", i), busca.indexOf(">", i));
  assert.match(tag, /ref=\{faixaRef\}/);
  assert.match(tag, /data-presa=\{faixaPresa \? "1" : "0"\}/);
  assert.match(tag, /data-barra-fixa/, "E780/Frente 3: continua a ser barra fixa");
  // Asserção alterada (E1461, Daniel 12/12): com o topo de volta ao celular, a faixa prende-se abaixo dele (top-18).
  assert.match(tag, /sticky top-18 z-30 bg-white lg:static/, "E780/E1461: o lugar da faixa não muda");
  assert.match(tag, /border-b lg:border-b-0/, "a borda tem sempre a mesma espessura: prender não empurra a lista 1 px");
  assert.match(tag, /faixaPresa \? "border-line" : "border-transparent"/);
  assert.doesNotMatch(tag, /shadow/, "sem sombra: a única da casa é a do botão flutuante");
  const efeito = busca.slice(busca.indexOf("const faixaRef"), busca.indexOf("}, []);", busca.indexOf("const faixaRef")));
  assert.match(efeito, /window\.addEventListener\("scroll", agendar, \{ passive: true \}\)/, "a faixa mede-se na rolagem");
  assert.match(efeito, /window\.addEventListener\("resize", agendar\)/);
  assert.match(efeito, /window\.removeEventListener\("scroll", agendar\)/);
  assert.match(efeito, /requestAnimationFrame\(medir\)/);
  assert.match(busca, /setFaixaPresa\(faixaEstaPresa\(\{ rolagem: window\.scrollY, topo: el\.getBoundingClientRect\(\)\.top, topoPreso: parseFloat\(getComputedStyle\(el\)\.top\) \}\)\)/);
});
