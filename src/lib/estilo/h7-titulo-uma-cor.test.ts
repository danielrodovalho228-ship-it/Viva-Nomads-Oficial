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
