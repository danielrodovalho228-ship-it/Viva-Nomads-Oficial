/*
  Pista 3, mordida do #4691 (destinos do menu, telas 8, 9 e 14). Mutantes que sobreviviam às travas do PR:
   • A1 a entrada mostra a prontidão do rascunho pela regra única (textoPronto sobre a pct do rascunho);
   • A2 a entrada lê o rascunho mais recente do servidor, e a falha da leitura só tira o cartão (nunca derruba a tela);
   • P2 no cadastro direto, uma cópia local VAZIA não vira a oferta "Continuar de onde parei".
  Roda: node --test src/lib/menu/e4691-menu-destinos-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

// Asserção alterada (SM-4, coordenador 15/12): a entrada da tela 14 está estacionada inteira neste componente;
// /dashboard/anunciar leva ao cadastro.
const ENTRADA = fonteSemComentarios(readFileSync("src/components/anuncio/entrada-anunciar-estacionada.tsx", "utf8"));
const CADASTRO = readFileSync("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx", "utf8");

test("P3-A1/A2: a entrada lê o rascunho do servidor e mostra a prontidão pela regra única", () => {
  assert.match(ENTRADA, /const r = await getLatestDraft\(\)\.catch\(\(\) => null\);/);
  assert.match(ENTRADA, /pronto: textoPronto\(\{ pct: r\.prontidao\?\.pct \?\? 0 \}\)/);
  assert.match(ENTRADA, /<EntradaAnunciar rascunho=\{rascunho\} \/>/);
});

test("P3-P2: no cadastro direto, só uma cópia local com conteúdo vira a oferta de continuar", () => {
  const local = CADASTRO.slice(CADASTRO.indexOf("const aplicarLocal = () => {"), CADASTRO.indexOf("getLatestDraft()"));
  const ramo = local.slice(local.indexOf("if (novoDireto) {"), local.indexOf("if (etapaParam !== null) {"));
  assert.ok(ramo.length > 0);
  assert.match(ramo, /if \(d && rascunhoLocalTemConteudo\(d\)\) setRascunhoLocal\(d\);/);
});
