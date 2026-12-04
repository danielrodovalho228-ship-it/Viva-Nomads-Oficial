/*
  Auditoria anti-"cara de IA" (04/12, ordem do Gerente, item 2): cores escritas à mão nas páginas públicas passam a vir
  do token do tema com a MESMA função — só quando o token tem a MESMA cor. As que não têm token igual ficam como estão,
  à espera de decisão (o Gerente/coordenador decidem se nasce um token novo): o azul oficial do logótipo (#0A4FD6), o
  verde do logótipo sobre fundo claro (#357A0E, escolhido por contraste ≥ 4,5:1) e a borda do selo Essencial
  (#b8b8b8, estudo E626).
  Roda: node --test src/lib/estilo/cores-a-mao-tokens.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
const logo = readFileSync(new URL("../../components/ui/logo.tsx", import.meta.url), "utf8");
const token = (nome: string) => new RegExp(`--color-${nome}:\\s*(#[0-9a-fA-F]{6})`).exec(css)?.[1]?.toLowerCase();
const wordmark = logo.slice(logo.indexOf("function Wordmark("));

test("o logótipo sobre fundo escuro usa os tokens: 'Viva' branco e 'Nomads' green-300 (a mesma cor de antes)", () => {
  assert.equal(token("green-300"), "#8fd63a", "o token green-300 é a mesma cor que estava à mão");
  assert.match(wordmark, /className=\{light \? "text-white" : undefined\}/);
  assert.match(wordmark, /className=\{light \? "text-green-300" : undefined\}/);
  assert.doesNotMatch(wordmark, /#FFFFFF|#8FD63A/i);
});

test("ficam à mão só as cores sem token igual (à espera de decisão), e só no fundo claro", () => {
  const literais = [...wordmark.matchAll(/#[0-9A-Fa-f]{6}/g)].map((m) => m[0].toUpperCase());
  assert.deepEqual(literais, ["#0A4FD6"]);
  assert.match(logo, /export const VERDE_WORDMARK_SOBRE_CLARO = "#357A0E";/);
  for (const c of ["#0a4fd6", "#357a0e", "#b8b8b8"]) {
    assert.ok(![...css.matchAll(/--color-[a-z0-9-]+:\s*(#[0-9a-fA-F]{6})/g)].some((m) => m[1].toLowerCase() === c), `${c} não tem token igual`);
  }
});
