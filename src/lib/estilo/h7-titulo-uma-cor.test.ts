/*
  H7 (decisão do Daniel, 05/12): em /para-proprietarios, o título do banner "Seu imóvel mobiliado ocupado por meses, com
  contrato" tinha a palavra "meses" pintada de verde-lima (<span className="text-green-300">). O título fica de UMA só cor:
  sai o destaque colorido da palavra. A trava prende o título como texto simples — sem nenhum elemento lá dentro (span,
  em, strong, mark…), nem classe, nem estilo — e o h1 do banner sem cor por palavra. A prova no navegador (a cor de cada
  pedaço do título igual à do h1, a 390 e a 1280) é a spec t2283.
  Roda: node --test src/lib/estilo/h7-titulo-uma-cor.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const TITULO = "Seu imóvel mobiliado ocupado por meses, com contrato";
const pagina = fonteSemComentarios(readFileSync(new URL("../../app/(public)/para-proprietarios/page.tsx", import.meta.url), "utf8"));
const banner = fonteSemComentarios(readFileSync(new URL("../../components/institucional/banner-topo.tsx", import.meta.url), "utf8"));

test("H7: o título do banner de /para-proprietarios é texto simples, de uma só cor (sem destaque na palavra 'meses')", () => {
  const usos = [...pagina.matchAll(/\btitulo=/g)];
  assert.equal(usos.length, 1, "um só título de banner na página");
  assert.ok(pagina.includes(`titulo={<>${TITULO}</>}`), "o título é texto simples, sem nenhum elemento lá dentro");
  // Nada de destaque colorido em parte nenhuma do texto do título.
  assert.doesNotMatch(pagina, /<(span|em|strong|mark|b|i|u)\b[^>]*>\s*meses\s*<\//);
  // (O link "/precos" do subtítulo continua com a sua cor de link: fora do título.)
  const bloco = pagina.slice(pagina.indexOf("titulo="), pagina.indexOf("subtitulo="));
  assert.doesNotMatch(bloco, /className|style=|<[a-zA-Z]|\{\s*["'`]/, "nada de classe, estilo, elemento ou pedaço solto no título");
});

test("H7: o h1 do banner não pinta palavras — uma classe de cor só no h1 inteiro, nenhuma no meio", () => {
  const h1 = banner.match(/<h1 className=\{([^}]*)\}>\{titulo\}<\/h1>/);
  assert.ok(h1, "o h1 do banner mostra o título tal como vem");
  assert.doesNotMatch(h1![1], /\btext-(green|lime|emerald|forest|sage|marca)/);
});

/*
  Mordida da Pista 3 (05/12) sobre o #4412, fugitivo A5: uma cor verde-lima escrita à mão aplicada só à PRIMEIRA LINHA do
  título (first-line:text-[#a3e635], ou uma regra ::first-line na folha) passava — a primeira linha saía verde e o resto
  branco. Fica proibida no título do banner qualquer regra de cor só para a primeira linha ou para a primeira letra, e
  qualquer cor escrita à mão: no h1 do BannerTopo, nos contentores dele, na chamada do banner em /para-proprietarios e na
  folha global.
  LIMITE NOMEADO pelo Gerente (A8): um sublinhado verde no título inteiro não é apanhado — as letras continuam de uma só cor.
*/
const PRIMEIRA = /first-line|first-letter|::?first-/i;
const COR_A_MAO = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(|\[color:|\btext-\[(?!\d)[^\]]*\]|\bcolor:\s*["'`]?(?!inherit|currentcolor)/i;

test("A5: o título do banner sem cor só na primeira linha ou na primeira letra, e sem cor escrita à mão", () => {
  // No BannerTopo, nenhuma regra de primeira linha/letra (no h1 nem num contentor com [&_h1]:…).
  assert.doesNotMatch(banner, PRIMEIRA);
  const h1 = banner.match(/<h1 className=\{([^}]*)\}>\{titulo\}<\/h1>/)![1];
  assert.doesNotMatch(h1, COR_A_MAO, "o h1 sem cor escrita à mão");
  assert.doesNotMatch(banner.match(/<h1\b[^>]*>/)![0], /style=/, "o h1 sem estilo em linha");
  // Na chamada do banner desta página (da abertura até ao subtítulo): nada de primeira linha/letra nem cor à mão.
  const chamada = pagina.slice(pagina.indexOf("<BannerTopo"), pagina.indexOf("subtitulo="));
  assert.ok(chamada.length > 0);
  assert.doesNotMatch(chamada, PRIMEIRA);
  assert.doesNotMatch(chamada, COR_A_MAO);
  // Na folha global, nenhuma regra de primeira linha/letra (hoje não há nenhuma em todo o site).
  const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8")
    .split("/*")
    .map((t, k) => (k === 0 ? t : t.slice(t.indexOf("*/") + 2)))
    .join("");
  assert.doesNotMatch(css, PRIMEIRA);
});

test("A5: o detector da cor à mão e da primeira linha apanha as formas e deixa passar a classe de cor da casa", () => {
  for (const c of ["first-line:text-[#a3e635]", "first-letter:text-lime-400", "[&_h1]:first-line:text-green-300", "h1::first-line { color: red }", "h1:first-letter{color:x}"])
    assert.match(c, PRIMEIRA, c);
  for (const c of ["text-[#a3e635]", "text-[rgb(163,230,53)]", "[color:#a3e635]", "style={{ color: \"#a3e635\" }}", "text-[oklch(0.9_0.2_130)]", "text-[var(--lima)]", "color: limegreen"])
    assert.match(c, COR_A_MAO, c);
  for (const c of ["mt-3 max-w-3xl font-title text-[28px] font-semibold leading-tight md:text-[40px]", "text-white", "text-green-300"])
    assert.doesNotMatch(c, COR_A_MAO, c);
});
