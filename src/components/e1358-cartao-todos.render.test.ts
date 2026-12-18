/*
  E1358 reaberto (decisão directa do Daniel, 09/12): o cartão novo vale para TODOS os anúncios, seja qual for o número
  de fotos. A alternativa do carrossel (setas e pontos) deixa de existir no cartão da busca.
    • 3 fotos ou mais → mosaico 1 grande + 2 pequenas (como já estava);
    • 2 fotos → mosaico 1 grande + 1 empilhada ao lado, na altura toda;
    • 1 foto → a foto única ocupa a área do mosaico;
    • em todos: sem setas, sem pontos, sem faixa que rola; só a 1.ª foto com prioridade; nível e coração sobre a foto.
  Prova o PropertyCard REAL renderizado (só as bordas são dublês: e1358-harness).
  Roda: node --test src/components/e1358-cartao-todos.render.test.ts
*/
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SAMPLE_PROPERTIES } from "../lib/properties.ts";
import type { Property } from "../lib/types.ts";
import { fonteSemComentarios } from "../lib/fonte-sem-comentarios.ts";

register("./e1358-harness/loader.mjs", import.meta.url);

const { PropertyCard } = await import("./property-card.tsx");

const BASE = SAMPLE_PROPERTIES.find((p) => p.id === "ube-001")!;
const comFotos = (n: number) => ({ ...BASE, nivel: "conforto", photos: BASE.photos.slice(0, n) }) as Property;
const cartao = (p: Property, props: Record<string, unknown> = {}) => renderToStaticMarkup(h(PropertyCard, { property: p, ...props }));
const pos = (html: string, testid: string) => html.indexOf(`data-testid="${testid}"`);
/** O trecho das fotos: do mosaico ao texto do cartão. */
const fotosDe = (html: string) => html.slice(pos(html, "cartao-foto"), pos(html, "cartao-texto"));
/** Cada foto do mosaico: o invólucro do BrandImage (onde ficam as classes de posição) com a <img> dentro. */
const imgs = (trecho: string) => trecho.match(/<div class="[^"]*" data-foto-estado="[^"]*"><img [^>]*>/g) ?? [];

/** Nada do carrossel antigo: faixa que rola, espaço de foto futura, pontos ou setas. */
function semCarrossel(html: string, n: number) {
  for (const marca of ["data-fotos=", "data-foto-depois", 'data-testid="cartao-pontos"', "snap-x", "overflow-x-auto"]) {
    assert.ok(!html.includes(marca), `${n} foto(s): "${marca}" do carrossel`);
  }
  for (const seta of ["Foto anterior", "Próxima foto"]) assert.ok(!html.includes(seta), `${n} foto(s): seta "${seta}"`);
}

/** Nível e coração sobre a foto, como nos cartões que já estavam certos. */
function seloECoracao(html: string, n: number) {
  assert.ok(pos(html, "card-nivel") >= 0, `${n} foto(s): o nível sobre a foto`);
  assert.ok(pos(html, "favorito") >= 0, `${n} foto(s): o coração`);
}

test("E1358-T1: com 1 foto, a foto única ocupa a área do mosaico, sem carrossel", () => {
  const html = cartao(comFotos(1));
  assert.ok(pos(html, "cartao-mosaico") >= 0, "1 foto: o cartão novo");
  assert.match(html, /data-testid="cartao-mosaico" data-fotos-mosaico="1"/);
  const fotos = imgs(fotosDe(html));
  assert.equal(fotos.length, 1, "1 foto: uma imagem");
  assert.match(fotos[0], /class="[^"]*\bcol-span-3 row-span-2 h-full w-full\b/, "1 foto: a área toda do mosaico");
  semCarrossel(html, 1);
  seloECoracao(html, 1);
});

test("E1358-T2: com 2 fotos, 1 grande + 1 empilhada ao lado na altura toda, sem carrossel", () => {
  const html = cartao(comFotos(2));
  assert.ok(pos(html, "cartao-mosaico") >= 0, "2 fotos: o cartão novo");
  assert.match(html, /data-testid="cartao-mosaico" data-fotos-mosaico="2"/);
  const fotos = imgs(fotosDe(html));
  assert.equal(fotos.length, 2, "2 fotos: duas imagens");
  assert.match(fotos[0], /class="[^"]*\bcol-span-2 row-span-2\b/, "2 fotos: a grande ocupa 2/3");
  assert.match(fotos[1], /class="[^"]*\brow-span-2\b/, "2 fotos: a segunda ao lado, na altura toda");
  assert.doesNotMatch(fotos[1], /col-span-2/);
  semCarrossel(html, 2);
  seloECoracao(html, 2);
});

test("E1358-T3: com 3 fotos ou mais, 1 grande + 2 pequenas (no máximo 3 no cartão), sem carrossel", () => {
  for (const n of [3, 8]) {
    const html = cartao(comFotos(n));
    assert.match(html, /data-testid="cartao-mosaico" data-fotos-mosaico="3"/, `${n} fotos`);
    const fotos = imgs(fotosDe(html));
    assert.equal(fotos.length, 3, `${n} fotos: três imagens`);
    assert.match(fotos[0], /class="[^"]*\bcol-span-2 row-span-2\b/);
    for (const f of fotos.slice(1)) assert.doesNotMatch(f, /row-span-2/, `${n} fotos: as pequenas empilham`);
    semCarrossel(html, n);
    seloECoracao(html, n);
  }
});

test("E1358-T4: em 1, 2 e 3 fotos, só a 1.ª foto do primeiro cartão leva prioridade", () => {
  for (const n of [1, 2, 3]) {
    const fotos = imgs(fotosDe(cartao(comFotos(n), { prioridade: true })));
    assert.ok(fotos.length > 0, `${n} foto(s): há fotos`);
    assert.equal(fotos.filter((f) => f.includes('data-priority="1"')).length, 1, `${n} foto(s)`);
    assert.ok(fotos[0]!.includes('data-priority="1"'), `${n} foto(s): a primeira`);
    assert.ok(!cartao(comFotos(n)).includes('data-priority="1"'), `${n} foto(s): sem prioridade fora do 1.º cartão`);
  }
});

test("E1358-T5: sem foto, continua o marcador (sem mosaico nem carrossel)", () => {
  const html = cartao(comFotos(0));
  assert.equal(pos(html, "cartao-mosaico"), -1);
  semCarrossel(html, 0);
});

test("E1358-T6: o carrossel do cartão deixa de existir no código", () => {
  const card = fonteSemComentarios(readFileSync(new URL("./property-card.tsx", import.meta.url), "utf8"));
  assert.doesNotMatch(card, /FotosCartao|SetasFotos|fotos-cartao|MIN_FOTOS_MOSAICO/);
  assert.ok(!existsSync(new URL("./property/fotos-cartao.tsx", import.meta.url)), "o componente do carrossel sai");
});

/*
  Pista 3 (mordida de b3b0fb3db): dois mutantes sobreviviam — a foto única carregada no tamanho da grande (2/3: fica
  desfocada no cartão todo) e as fotos do mosaico com cantos e com o véu escuro do tratamento. Esta trava fecha os dois.
*/
test("E1358-T7: tamanho certo de cada foto e mosaico sem cantos nem véu, em 1, 2 e 3 fotos", () => {
  // Asserção alterada (desempenho parte 3, §28, 17/12): a cláusula do celular passa de 100vw/66vw/33vw à largura medida
  // do cartão de uma coluna (100vw − 66 px) e das suas frações; a do computador fica. Mesma força: o texto exato de cada
  // uma das três, e a única continua diferente da grande (o mutante da foto única no tamanho da grande segue morto).
  const SIZES = {
    unica: "(max-width: 640px) calc(100vw - 66px), (max-width: 1024px) 50vw, 30vw",
    grande: "(max-width: 640px) calc((100vw - 66px - 8px) * 2 / 3 + 4px), (max-width: 1024px) 33vw, 20vw",
    pequena: "(max-width: 640px) calc((100vw - 66px - 8px) / 3), (max-width: 1024px) 17vw, 10vw",
  };
  const esperado: Record<number, string[]> = { 1: [SIZES.unica], 2: [SIZES.grande, SIZES.pequena], 3: [SIZES.grande, SIZES.pequena, SIZES.pequena] };
  for (const n of [1, 2, 3]) {
    const trecho = fotosDe(cartao(comFotos(n)));
    const fotos = imgs(trecho);
    assert.deepEqual(fotos.map((f) => /sizes="([^"]*)"/.exec(f)?.[1]), esperado[n], `${n} foto(s): sizes`);
    for (const f of fotos) assert.match(f, /^<div class="[^"]*\brounded-none\b/, `${n} foto(s): sem cantos dentro do mosaico`);
    assert.ok(!trecho.includes("bg-night/20"), `${n} foto(s): sem o véu do tratamento`);
  }
});
