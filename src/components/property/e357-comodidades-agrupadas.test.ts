/* Roda: node --test src/components/property/e357-comodidades-agrupadas.test.ts
  E357: a lista de comodidades do anúncio ("Tem") é agrupada por categoria (ícone por item, grade par) — não uma lista plana. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync("src/components/property/amenities-grid.tsx", "utf8");

// Asserção alterada (E1454 fatia 2, 12/12): com ou sem o "Não tem", o "Tem" mostra as principais e a lista completa
// AGRUPADA por categoria abre ali mesmo, no botão "Ver tudo o que tem" (mockup aprovado). O agrupamento continua o mesmo.
test("E357: com 'Tem' × 'Não tem', a lista completa do 'Tem' renderiza um grupo por categoria (no botão)", () => {
  assert.match(src, /testidConteudo="comodidades-lista-completa"\s*>\s*<div className="grid gap-6">\s*\{blocos\.imovel\.map\(\(g\) => \(\s*<GrupoDeComodidades key=\{g\.category\} grupo=\{g\} \/>/);
});

test("E357: o grupo tem título com o ícone da categoria e itens com ícone em grade de 2 colunas; a folha usa o mesmo componente", () => {
  const g = src.slice(src.indexOf("function GrupoDeComodidades"), src.indexOf("export function AmenitiesGrid"));
  assert.match(g, /data-testid="comodidades-categoria"/);
  assert.match(g, /grid grid-cols-2 gap-x-4 gap-y-3/);
  assert.match(g, /<ItemComodidade key=\{item\} item=\{item\} \/>/);
  // Asserção alterada (E1454 fatia 2): a lista completa já não é uma folha; o conteúdo do botão usa o mesmo componente.
  const folha = src.slice(src.indexOf('testidConteudo="comodidades-lista-completa"'));
  assert.match(folha, /<GrupoDeComodidades key=\{g\.category\} grupo=\{g\} \/>/);
});

test("E357: sem 'Não tem' continua a grade única das principais (e o botão 'Ver todas' abre a lista agrupada)", () => {
  // Asserção alterada (E1454 fatia 2): a grade das principais ganha a margem do título "Tem" quando há "Não tem".
  assert.match(src, /grid grid-cols-2 gap-x-4 gap-y-3`\} data-testid="comodidades-principais" \{\.\.\.tapar\}>/);
  assert.match(src, /comodidades-ver-todas/);
});
