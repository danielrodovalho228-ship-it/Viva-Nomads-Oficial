/*
  H2 (auditoria Hallmark das páginas públicas, 05/12): a barra de separadores do telemóvel punha os rótulos a 10 px abaixo
  de 375 px (E229, para "Interessados" caber numa coluna de 72 px), e o número das não lidas a 10 px. A regra 75 pede
  texto funcional a 11 px ou mais. Medido no navegador com a fonte da casa (11 px, semibold): todos os rótulos cabem a
  360 px (coluna de 72 px, sem folga lateral: "Interessados" 68,7 px); a 320 px (coluna de 64 px) só "Interessados" pede
  o espaçamento mais justo (65,4 → ~62 px); e a 375 px, com a folga lateral, sobravam 67 px e o rótulo era cortado (já
  antes). Por isso: 11 px sempre; sem folga lateral abaixo de 390; tracking-tighter só abaixo de 360. O nome aprovado de
  cada separador fica (E85).
  Roda: node --test src/components/layout/h2-separadores-legiveis.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

// E1427: a barra de baixo é a BarraMenuUnico (components/menu-unico/pecas.tsx), com o desenho das capturas aprovadas.
const barra = fonteSemComentarios(readFileSync(new URL("../menu-unico/pecas.tsx", import.meta.url), "utf8"));

// Asserção alterada (E1427, menu único): o rótulo fica a 12 px a 390 px (o mockup aprovado) e a 11 px abaixo de 390, sem
// folga lateral, com o espaçamento justo abaixo de 360 — nunca abaixo de 11 px (regra 75). Antes: 11 px em todas as larguras.
test("o rótulo do separador nunca fica abaixo de 11 px (12 px a 390, 11 px abaixo de 390)", () => {
  // Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026; mordida da Pista 3 do
  // #4741): o rótulo deixa de ser whitespace-nowrap (cortava "Meus imóveis") e parte no espaço; a aba encosta em cima
  // (justify-start, antes justify-center), sem o gap-1, e o rótulo tem linha de 12 px (leading-3): duas linhas cabem nos mesmos
  // 48 px e a barra fica nos 61 px. Os tamanhos de letra (12/11 px) e o espaçamento entre letras ficam iguais.
  assert.match(barra, /<span className="block max-w-full text-center text-balance leading-3 max-\[389px\]:text-\[11px\] max-\[359px\]:tracking-tighter" data-rotulo>/);
  assert.match(barra, /relative flex min-h-12 flex-col items-center justify-start text-xs/);
  assert.match(barra, /pb-2 pt-1 max-\[389px\]:px-0/);
});

test("o número das não lidas fica a 12 px (acima dos 11 px da regra 75)", () => {
  assert.match(barra, /rounded-full bg-forest px-1 text-xs font-semibold text-white/);
});

test("nenhum tamanho de letra abaixo de 11 px na barra de separadores (com ou sem variante de largura)", () => {
  assert.doesNotMatch(barra, /(?:^|[\s"'`])(?:[\w-]+(?:\[[^\]]*\])?:)*text-\[(?:[0-9]|10)(?:\.\d+)?px\]/);
  assert.doesNotMatch(barra, /text-\[0?\.(?:[0-5]\d*|6[0-7]\d*)rem\]/);
});

// A t643 (a trava do E229 no laboratório) esperava 10 px abaixo de 375 px. Decisão do Gerente (05/12): a medição do H2
// substitui essa regra; a t643 passa a prender 11 px em todas as larguras e nenhum rótulo cortado, de 320 a 390 px.
const t643 = fonteSemComentarios(readFileSync(new URL("../../../tests/e2e/specs/t643-e229-barra-360.spec.ts", import.meta.url), "utf8"));

test("a t643 prende 11 px abaixo de 390, 12 px a 390, e nenhum rótulo cortado, de 320 a 390 px", () => {
  assert.match(t643, /for \(const largura of \[320, 360, 375, 390\] as const\)/);
  assert.match(t643, /expect\(new Set\(m\.map\(\(i\) => i\.fonte\)\), "rótulos a 11 px \(12 px a 390\)"\)\.toEqual\(new Set\(\[largura === 390 \? "12px" : "11px"\]\)\);/);
  assert.match(t643, /expect\(m\.filter\(\(i\) => i\.cortado\)\.map\(\(i\) => i\.rotulo\), "rótulos cortados"\)\.toEqual\(\[\]\);/);
  assert.doesNotMatch(t643, /10px/);
});
