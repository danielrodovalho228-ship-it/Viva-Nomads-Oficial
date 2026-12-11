/* Roda: node --test src/lib/anuncio/previa-resumo.test.ts — conformidade do cadastro (mockup cadastro-imovel-09,
   01/11): a prévia do Passo 9 fecha com "Resumo: Disponível a partir de 12/11 · Mínimo 30 dias". */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resumoDisponibilidadePrevia } from "./assistente-telas.ts";

test("resumo da disponibilidade (mesma regra de data da página do imóvel)", () => {
  assert.equal(resumoDisponibilidadePrevia("2026-11-12", "30", "2026-11-01"), "Resumo: Disponível a partir de 12/11 · Mínimo 30 dias");
  assert.equal(resumoDisponibilidadePrevia("", 60, "2026-11-01"), "Resumo: Data de início não informada · Mínimo 60 dias");
  assert.equal(resumoDisponibilidadePrevia("2026-10-01", "90", "2026-11-01"), "Resumo: Disponível agora · Mínimo 90 dias");
  assert.equal(resumoDisponibilidadePrevia("2026-11-12", "", "2026-11-01"), "Resumo: Disponível a partir de 12/11");
});

// Asserção alterada (cadastro v2 Lote 2, 11/12): decisão #8 do Gerente — a linha "Resumo: …" sai da prévia (não é conteúdo do anúncio), em todos os passos.
test("o resumo já não entra na prévia (nem no Passo 9)", () => {
  const pagina = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(pagina, /resumo=\{|resumoDisponibilidadePrevia/);
  const previa = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/previa-anuncio.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(previa, /p\.resumo|previa-resumo/);
});
