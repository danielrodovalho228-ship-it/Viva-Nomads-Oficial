/*
  Auditoria anti-"cara de IA" (04/12, ordem do Gerente, item 2): cores escritas à mão nas páginas públicas passam a vir
  do token do tema com a MESMA função — só quando o token tem a MESMA cor. As que não tinham token igual (decisão do Gerente,
  04/12) ganharam um token novo com EXATAMENTE a mesma cor:
  o azul oficial do logótipo (#0A4FD6), o
  verde do logótipo sobre fundo claro (#357A0E, escolhido por contraste ≥ 4,5:1) e a borda do selo Essencial
  (#b8b8b8, estudo E626).
  Roda: node --test src/lib/estilo/cores-a-mao-tokens.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
const logo = readFileSync(new URL("../../components/ui/logo.tsx", import.meta.url), "utf8");
const token = (nome: string) => new RegExp(`--color-${nome}:\\s*(#[0-9a-fA-F]{6})`).exec(css)?.[1]?.toLowerCase();
const wordmark = logo.slice(logo.indexOf("function Wordmark("));

test("o logótipo sobre fundo escuro usa os tokens: 'Viva' branco e 'Nomads' green-300 (a mesma cor de antes)", () => {
  assert.equal(token("green-300"), "#8fd63a", "o token green-300 é a mesma cor que estava à mão");
  assert.match(wordmark, /className=\{light \? "text-white" : /);
  assert.match(wordmark, /className=\{light \? "text-green-300" : /);
  assert.doesNotMatch(wordmark, /#FFFFFF|#8FD63A/i);
});

// Decisão do Gerente (04/12): as 3 cores sem token igual NÃO trocam pela mais próxima — nasce um token com EXATAMENTE a
// mesma cor para cada uma, e o código usa o token. A aparência não muda nem um tom.
const corSelo = readFileSync(new URL("../../components/property/selos-foto.tsx", import.meta.url), "utf8");

test("3 tokens novos com exatamente as mesmas cores: azul do logótipo, verde do logótipo sobre claro, borda do selo Essencial", () => {
  assert.equal(token("marca-azul"), "#0a4fd6");
  assert.equal(token("marca-verde-sobre-claro"), "#357a0e");
  assert.equal(token("selo-essencial-borda"), "#b8b8b8");
});

test("o logótipo e o selo Essencial usam os tokens; nenhuma das 3 cores fica à mão nesses componentes", () => {
  assert.match(wordmark, /className=\{light \? "text-white" : "text-marca-azul"\}/);
  assert.match(wordmark, /className=\{light \? "text-green-300" : "text-marca-verde-sobre-claro"\}/);
  assert.doesNotMatch(wordmark, /style=/);
  assert.match(corSelo, /essencial: "border-selo-essencial-borda bg-white text-ink",/);
  for (const f of [logo, corSelo]) assert.doesNotMatch(fonteSemComentarios(f), /#0A4FD6|#357A0E|#b8b8b8/i);
});
