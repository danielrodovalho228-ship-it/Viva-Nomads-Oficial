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

const barra = fonteSemComentarios(readFileSync(new URL("./mobile-tab-bar.tsx", import.meta.url), "utf8"));

test("o rótulo do separador fica a 11 px em todas as larguras (sem a descida a 10 px abaixo de 375)", () => {
  // Asserção alterada (E1404, 11/12): o rótulo passa por rotuloDaAba (com 6 abas, os nomes curtos "Chat" e "Interesse");
  // a classe — 11 px em todas as larguras — é a mesma. Antes: ...tracking-tighter">\{tab\.label\}<\/span>.
  assert.match(barra, /<span className="block w-full truncate px-1 text-center max-\[389px\]:px-0 max-\[359px\]:tracking-tighter">\{rotuloDaAba\(tab, lista\.length\)\}<\/span>/);
  assert.match(barra, /min-h-14 min-w-0 flex-col items-center justify-center gap-1 py-2 text-\[11px\] font-semibold/);
});

test("o número das não lidas fica a 11 px", () => {
  assert.match(barra, /rounded-full bg-champagne px-1 text-\[11px\] leading-none font-semibold tabular-nums/);
});

test("nenhum tamanho de letra abaixo de 11 px na barra de separadores (com ou sem variante de largura)", () => {
  assert.doesNotMatch(barra, /(?:^|[\s"'`])(?:[\w-]+(?:\[[^\]]*\])?:)*text-\[(?:[0-9]|10)(?:\.\d+)?px\]/);
  assert.doesNotMatch(barra, /text-\[0?\.(?:[0-5]\d*|6[0-7]\d*)rem\]/);
});

// A t643 (a trava do E229 no laboratório) esperava 10 px abaixo de 375 px. Decisão do Gerente (05/12): a medição do H2
// substitui essa regra; a t643 passa a prender 11 px em todas as larguras e nenhum rótulo cortado, de 320 a 390 px.
const t643 = fonteSemComentarios(readFileSync(new URL("../../../tests/e2e/specs/t643-e229-barra-360.spec.ts", import.meta.url), "utf8"));

test("a t643 prende 11 px em todas as larguras e nenhum rótulo cortado, de 320 a 390 px", () => {
  assert.match(t643, /for \(const largura of \[320, 360, 375, 390\] as const\)/);
  assert.match(t643, /expect\(new Set\(m\.map\(\(i\) => i\.fonte\)\), "rótulos a 11 px"\)\.toEqual\(new Set\(\["11px"\]\)\);/);
  assert.match(t643, /expect\(m\.filter\(\(i\) => i\.cortado\)\.map\(\(i\) => i\.rotulo\), "rótulos cortados"\)\.toEqual\(\[\]\);/);
  assert.doesNotMatch(t643, /10px/);
});
