/* Roda: node --test src/lib/anuncio/previa-resumo.test.ts — era: a prévia do Passo 9 fechava com "Resumo: …" (mockup
   cadastro-imovel-09, 01/11). Cadastro v2, Lote 2 (decisões do Gerente, 11/12): a linha saiu da prévia e a função que a
   montava (resumoDisponibilidadePrevia) foi apagada; o teste dela saiu com ela. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Asserção alterada (cadastro v2 Lote 2, 11/12): decisão #8 do Gerente — a linha "Resumo: …" sai da prévia (não é conteúdo do anúncio), em todos os passos.
test("o resumo já não entra na prévia (nem no Passo 9)", () => {
  const pagina = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(pagina, /resumo=\{|resumoDisponibilidadePrevia/);
  const previa = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/previa-anuncio.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(previa, /p\.resumo|previa-resumo/);
});
