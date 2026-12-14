/*
  E1454 fatia 2 (12/12) — quanto fica à vista em cada bloco longo da página do anúncio (mockup aprovado).
  Roda: node --test src/lib/anuncio/e1454-fatia2.test.ts
*/
import assert from "node:assert/strict";
import { test } from "node:test";
import { AVALIACOES_A_VISTA, MESES_A_VISTA, PERTO_A_VISTA, dividir, maisRecentesPrimeiro, mesesDaEpoca, resumoPertoFechado } from "./abre-fecha.ts";

test("F1: seis linhas do perto, dois meses e duas avaliações à vista", () => {
  assert.equal(PERTO_A_VISTA, 6);
  assert.equal(MESES_A_VISTA, 2);
  assert.equal(AVALIACOES_A_VISTA, 2);
});

test("F2: dividir guarda a ordem e põe o resto atrás do botão", () => {
  assert.deepEqual(dividir([1, 2, 3, 4, 5, 6, 7, 8], 6), { aVista: [1, 2, 3, 4, 5, 6], resto: [7, 8] });
  assert.deepEqual(dividir([1, 2], 6), { aVista: [1, 2], resto: [] });
});

test("F3: as duas avaliações mais recentes à vista, as outras atrás; sem data vai para o fim", () => {
  const r = [
    { a: "Jorge", d: "2025-10-02" },
    { a: "Sem data", d: undefined },
    { a: "Renata", d: "2026-03-10" },
    { a: "Ana", d: "2024-01-05" },
  ];
  const { aVista, resto } = maisRecentesPrimeiro(r, (x) => x.d);
  assert.deepEqual(aVista.map((x) => x.a), ["Renata", "Jorge"]);
  assert.deepEqual(resto.map((x) => x.a), ["Ana", "Sem data"]);
  // "aaaa-mm" (avaliações de exemplo) ordena igual.
  assert.deepEqual(maisRecentesPrimeiro([{ m: "2025-10" }, { m: "2026-03" }, { m: "2025-12" }], (x) => x.m).aVista.map((x) => x.m), ["2026-03", "2025-12"]);
  // Datas iguais mantêm a ordem recebida.
  assert.deepEqual(maisRecentesPrimeiro([{ n: 1, m: "2026-01" }, { n: 2, m: "2026-01" }], (x) => x.m, 1).aVista.map((x) => x.n), [1]);
});

test("F4: a época toda — até o 'disponível até', ou até o fim da estadia máxima", () => {
  // Com "disponível até" 10/02/2027: dezembro, janeiro e fevereiro.
  assert.deepEqual(mesesDaEpoca("2026-12-11", { ate: "2027-02-10" }), [
    { year: 2026, month: 11 },
    { year: 2027, month: 0 },
    { year: 2027, month: 1 },
  ]);
  // Sem "disponível até", a estadia máxima do anúncio (90 dias a partir de 11/12 → 11/03): 4 meses.
  assert.equal(mesesDaEpoca("2026-12-11", { maxDias: 90 }).length, 4);
  // Sem nada, a trava da Viva (180 dias → 09/06/2027): de dezembro a junho, 7 meses.
  assert.equal(mesesDaEpoca("2026-12-11").length, 7);
  // Nunca menos que os dois meses à vista, nem com o "até" no mesmo mês.
  assert.equal(mesesDaEpoca("2026-12-11", { ate: "2026-12-20" }).length, 2);
  // "Até" no passado da âncora não conta: vale a estadia máxima.
  assert.equal(mesesDaEpoca("2026-12-11", { ate: "2026-11-01", maxDias: 60 }).length, 3);
});

test("F5: o resumo do perto fechado diz o que abre", () => {
  assert.equal(resumoPertoFechado(["Escola", "Parque", "Coworking"]), "Abre Escola, Parque e Coworking");
  assert.equal(resumoPertoFechado(["Escola"]), "Abre Escola");
  assert.equal(resumoPertoFechado(["Escola", "Escola ", ""]), "Abre Escola");
  assert.equal(resumoPertoFechado([]), "");
});
