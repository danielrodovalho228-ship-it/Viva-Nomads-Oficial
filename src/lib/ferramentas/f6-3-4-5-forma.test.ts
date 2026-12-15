/*
  Veredito DEFEITO da Pista 4 à F6 @345aba532 (comentário 7719955797), as medidas contra as classes do mockup
  (ferramentas-proprietario, .card .sec .rule .pill .cta.o .note .no):
  - F6-3 (tela 9): "Ver o retorno da mobília" DENTRO do cartão "Onde ganha mais", em .cta.o (contorno 1,6 px #0B5136,
    letra #0B5136 15/800, raio 14), e não o botão secondary (1 px #222, 14/600, raio 8) fora do cartão.
  - F6-4 (tela 18): o estado numa pílula tracejada (.pill: 1,6 px #9DB3A8, 12,5/700 #33523F); o título do cartão a
    16,5/800 (.sec); "Como funciona" num cartão próprio.
  - F6-5 (tela 9): o nome da casa a 12,5 #6B7D74 (.no); o valor a 13/800; as barras #0B5136 e #3D8B37 (trilho #DFE5E1);
    a nota centrada a 12,5 #6B7D74 (.note); "Onde ganha mais" a 16,5/800 (.sec).
  O peso 800 e estas cores não passam nas classes (travas da casa): vivem em tokens do tema e em regras com âmbito
  main[data-ferramenta], como o F0-3.
  Roda: node --test src/lib/ferramentas/f6-3-4-5-forma.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));
const CSS = ler("../../app/globals.css");
const T9 = ler("../../app/(dashboard)/dashboard/comparar-casas/page.tsx");
const T18 = ler("../../app/(dashboard)/dashboard/verificacao/page.tsx");
const token = (n: string) => new RegExp(`--color-${n}:\\s*(#[0-9a-f]{6})`, "i").exec(CSS)?.[1]?.toLowerCase();
const regra = (sel: string) => {
  const i = CSS.indexOf(`main[data-ferramenta] ${sel} {`);
  return i < 0 ? "" : CSS.slice(i, CSS.indexOf("}", i));
};

test("C1: as cores do mockup são tokens do tema", () => {
  assert.equal(token("ferr-verde"), "#0b5136");
  assert.equal(token("ferr-verde-2"), "#3d8b37");
  assert.equal(token("ferr-trilho"), "#dfe5e1");
  assert.equal(token("ferr-apoio"), "#6b7d74");
  assert.equal(token("ferr-texto"), "#33523f");
  assert.equal(token("ferr-pilula"), "#9db3a8");
});

test("C2: as regras com âmbito main[data-ferramenta] reproduzem as classes do mockup", () => {
  assert.match(regra(".vn-sec"), /font-size: 16\.5px;\s*font-weight: 800;/);
  assert.match(regra(".vn-cta-o"), /border: 1\.6px solid var\(--color-ferr-verde\);[\s\S]*color: var\(--color-ferr-verde\);[\s\S]*font-size: 15px;\s*font-weight: 800;[\s\S]*border-radius: 14px;/);
  assert.match(regra(".vn-pill"), /border: 1\.6px dashed var\(--color-ferr-pilula\);[\s\S]*color: var\(--color-ferr-texto\);[\s\S]*font-size: 12\.5px;\s*font-weight: 700;/);
  assert.match(regra(".vn-no"), /font-size: 12\.5px;[\s\S]*color: var\(--color-ferr-apoio\);/);
  assert.match(regra(".vn-note"), /text-align: center;[\s\S]*font-size: 12\.5px;[\s\S]*color: var\(--color-ferr-apoio\);/);
  assert.match(regra(".vn-valor"), /font-size: 13px;\s*font-weight: 800;/);
  assert.match(regra(".vn-barra-trilho"), /background: var\(--color-ferr-trilho\);/);
  assert.match(regra(".vn-barra-maior"), /background: var\(--color-ferr-verde\);/);
  assert.match(regra(".vn-barra"), /background: var\(--color-ferr-verde-2\);/);
});

test("F6-3: o botão do retorno da mobília está dentro do cartão Onde ganha mais, em vn-cta-o", () => {
  const cartao = T9.slice(T9.indexOf('data-testid="comparar-onde-ganha-mais"'));
  const fim = cartao.indexOf("</div>");
  assert.match(cartao.slice(0, fim), /<Link href="\/dashboard\/mobilia" className="vn-cta-o"[^>]*>\s*Ver o retorno da mobília/);
  assert.doesNotMatch(T9, /variant="secondary"[^>]*>\s*Ver o retorno da mobília/);
});

test("F6-5: a letra e as cores da tela 9 pelas classes do mockup", () => {
  assert.match(T9, /<p className="vn-sec">Onde ganha mais<\/p>/);
  assert.match(T9, /className="vn-no[^"]*"[^>]*>\s*\{c\.title\}/);
  assert.match(T9, /className="vn-valor[^"]*" data-testid="comparar-casa-media"/);
  assert.match(T9, /vn-barra-trilho/);
  assert.match(T9, /b\.maior \? "vn-barra-maior" : "vn-barra"/);
  assert.match(T9, /<p className="vn-note" data-testid="comparar-nota-fonte">/);
  assert.doesNotMatch(T9, /bg-forest|bg-sage\b/);
});

test("F6-4: o estado na pílula, o título a 16,5/800 e Como funciona num cartão próprio", () => {
  const painel = T18.slice(T18.indexOf("function EstadoDaVerificacaoPainel"), T18.indexOf("type StatusCaf"));
  assert.match(painel, /<p className="vn-sec">\{TITULO_SUA_VERIFICACAO\}<\/p>/);
  assert.match(painel, /<span className="vn-pill" data-testid="verificacao-estado-titulo">\{e\.titulo\}<\/span>/);
  assert.doesNotMatch(painel, /<Panel title=\{TITULO_SUA_VERIFICACAO\}>/);
  assert.match(painel, /<Panel data-testid="verificacao-como-funciona">\s*<p className="vn-sec">Como funciona<\/p>/);
  assert.doesNotMatch(painel, /border-t border-line pt-3" data-testid="verificacao-como-funciona"/);
});
