/*
  E1471 F6+, tela 9 do mockup (Comparar as minhas casas): o que cada casa rendeu por mês nos últimos 6 meses (a média
  dos aluguéis registrados, a mesma regra dos 6 meses de Ganhos), "Onde ganha mais" só com o facto (sem a recomendação
  de mobília do mockup, que pede uma conta que a casa ainda não faz), "Ver o retorno da mobília" e a nota da fonte.
  Leitura falhada: "—", nunca R$ 0.
  Roda: node --test src/lib/ferramentas/f6-tela9-comparar.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mediaSeisMesesPorCasa, ondeGanhaMais, NOTA_FONTE_COMPARAR } from "./comparar.ts";
import { formatBRL } from "../utils.ts";

const PAGINA = readFileSync(new URL("../../app/(dashboard)/dashboard/comparar-casas/page.tsx", import.meta.url), "utf8");
const pg = (valor: number, data: string, tipo = "aluguel") => ({ tipo, valor, dataPagamento: data });

test("M1: a média dos 6 meses por casa (cancelado e caução fora; casa sem nada = 0 de verdade)", () => {
  const contratos = [
    { propertyId: "a", status: "ativo", pagamentos: [pg(3000, "2026-12-02"), pg(3000, "2026-11-02"), pg(3000, "2026-12-02", "caucao")] },
    { propertyId: "a", status: "cancelado", pagamentos: [pg(9999, "2026-10-02")] },
    { propertyId: "b", status: "concluido", pagamentos: [pg(1200, "2026-07-10"), pg(1000, "2026-06-10")] },
  ];
  const m = mediaSeisMesesPorCasa(contratos, ["a", "b", "c"], "2026-12-14");
  assert.ok(m);
  assert.equal(m!.get("a"), 1000);
  assert.equal(m!.get("b"), 200);
  assert.equal(m!.get("c"), 0);
  assert.equal(mediaSeisMesesPorCasa(null, ["a"], "2026-12-14"), null);
});

test("M2: onde ganha mais — a casa de maior média, com duas casas ou mais e alguma receita", () => {
  const casas = [{ id: "a", title: "Casa Tibery" }, { id: "b", title: "Apto Centro" }];
  assert.equal(ondeGanhaMais(casas, new Map([["a", 3690], ["b", 2880]])), `Casa Tibery: ${formatBRL(3690)} por mês, em média, nos últimos 6 meses.`);
  assert.equal(ondeGanhaMais(casas, new Map([["a", 1000], ["b", 2880]])), `Apto Centro: ${formatBRL(2880)} por mês, em média, nos últimos 6 meses.`);
  assert.equal(ondeGanhaMais(casas.slice(0, 1), new Map([["a", 3690]])), null);
  assert.equal(ondeGanhaMais(casas, new Map([["a", 0], ["b", 0]])), null);
  assert.equal(ondeGanhaMais(casas, null), null);
});

test("M3: os textos e a página", () => {
  assert.equal(NOTA_FONTE_COMPARAR, "Só as suas casas, com os seus números. Nada de médias de outras pessoas.");
  // ASSERÇÃO ALTERADA (veredito DEFEITO da Pista 4 à F6, 7717579466: a tela 9 na forma do mockup, lista com barras, não tabela): saiu o título da coluna (TITULO_MEDIA_SEIS_MESES), que só servia à tabela.
  assert.match(PAGINA, /mediaSeisMesesPorCasa\(/);
  assert.match(PAGINA, /data-testid="comparar-casa-media"/);
  // ASSERÇÃO ALTERADA (veredito DEFEITO da Pista 4 à F6, 7717579466: a tela 9 na forma do mockup, lista com barras, não tabela): o valor (ou o traço sem leitura) vem de barrasComparar, testada em f6-tela9-forma (B1, B2).
  assert.match(PAGINA, /\{b\.valor\}/);
  assert.match(PAGINA, /data-testid="comparar-onde-ganha-mais"/);
  assert.match(PAGINA, /href="\/dashboard\/mobilia"[^>]*>\s*Ver o retorno da mobília/);
  assert.match(PAGINA, /\{NOTA_FONTE_COMPARAR\}/);
  assert.match(PAGINA, /catch \{\s*return null;/);
});
