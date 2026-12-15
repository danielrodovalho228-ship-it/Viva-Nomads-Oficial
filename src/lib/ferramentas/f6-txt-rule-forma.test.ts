/*
  Resíduos do veredito PRONTO da Pista 4 à F6 @73b541cd9 (comentário 7720626617), curados no #4685 a pedido do Gerente:
  - o texto do "Como funciona" (tela 18) e do "Onde ganha mais" (tela 9) segue o .txt do mockup — 14 px, linha 1,55,
    #33523F —, e não #3F3F3F (text-muted) nem #222222 (text-ink);
  - as linhas rótulo → valor do estado da verificação (tela 18) seguem o .rule do mockup: 14,5 px, e não 14 (text-sm).
  Como no F6-3/4/5, a cor vive no token --color-ferr-texto e as medidas numa regra com âmbito main[data-ferramenta].
  Roda: node --test src/lib/ferramentas/f6-txt-rule-forma.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));
const CSS = ler("../../app/globals.css");
const T9 = ler("../../app/(dashboard)/dashboard/comparar-casas/page.tsx");
const T18 = ler("../../app/(dashboard)/dashboard/verificacao/page.tsx");
const regra = (sel: string) => {
  const i = CSS.indexOf(`main[data-ferramenta] ${sel} {`);
  return i < 0 ? "" : CSS.slice(i, CSS.indexOf("}", i));
};

test("R1: .vn-txt reproduz o .txt do mockup (14 px, linha 1,55, cor do token #33523F)", () => {
  assert.match(regra(".vn-txt"), /font-size: 14px;\s*line-height: 1\.55;\s*color: var\(--color-ferr-texto\);/);
  assert.match(CSS, /--color-ferr-texto:\s*#33523f/i);
});

test("R2: .vn-rule reproduz o tamanho do .rule do mockup (14,5 px)", () => {
  assert.match(regra(".vn-rule"), /font-size: 14\.5px;/);
});

test("R3: o texto do Onde ganha mais (tela 9) está em vn-txt, sem text-ink nem text-sm", () => {
  const cartao = T9.slice(T9.indexOf('data-testid="comparar-onde-ganha-mais"'));
  const fim = cartao.indexOf("</div>");
  assert.match(cartao.slice(0, fim), /<p className="vn-txt">\{ganhaMais\}<\/p>/);
  assert.doesNotMatch(T9, /className="[^"]*text-ink[^"]*">\{ganhaMais\}/);
});

test("R4: o texto do Como funciona (tela 18) está em vn-txt, sem text-muted nem text-sm", () => {
  const cartao = T18.slice(T18.indexOf('data-testid="verificacao-como-funciona"'));
  const fim = cartao.indexOf("</Panel>");
  assert.match(cartao.slice(0, fim), /<p className="vn-txt">\{COMO_FUNCIONA_VERIFICACAO\}<\/p>/);
  assert.doesNotMatch(T18, /className="[^"]*text-muted[^"]*">\{COMO_FUNCIONA_VERIFICACAO\}/);
});

test("R5: as linhas do estado (tela 18) estão em vn-rule, e o rótulo e o valor não fixam 14 px (text-sm)", () => {
  const linha = T18.slice(T18.indexOf("e.linhas.map"));
  const fim = linha.indexOf("</dl>");
  const bloco = linha.slice(0, fim);
  assert.match(bloco, /className="vn-rule [^"]*" data-testid="verificacao-estado-linha"/);
  assert.doesNotMatch(bloco, /<d[td] className="[^"]*text-sm/);
});
