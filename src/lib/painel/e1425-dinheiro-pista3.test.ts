import { test } from "node:test";
import assert from "node:assert/strict";
import { totalContratadoDoContrato, type ContratoParaDinheiro } from "./dinheiro-dono.ts";

/* E1425 — mordida da Pista 3 (sobrevivente D16): as contas congeladas contam pelos MESES de cada bloco, não pelo número de blocos. */
const base = (blocos: ContratoParaDinheiro["blocos"]): ContratoParaDinheiro => ({
  id: "c1",
  status: "ativo",
  assinadoPelasDuas: true,
  prazoTotalDias: 0,
  blocos,
  proposta: null,
  congeladas: { outrosCustosMes: 200, limpezaEstadia: { valorMes: 100 } },
  encerradoEm: null,
  parcelasTaxa: [],
  taxaFechamento: null,
});

test("P3-1 — um bloco de 3 meses: aluguel + 3 × (outros custos + limpeza do mês)", () => {
  const c = base([{ meses: 3, inicio: null, fim: null, valor: 9000, status: "ativo" }]);
  assert.equal(totalContratadoDoContrato(c), 9000 + 3 * 300);
});

test("P3-2 — dois blocos (3 + 2 meses): as contas valem 5 meses", () => {
  const c = base([
    { meses: 3, inicio: null, fim: null, valor: 9000, status: "ativo" },
    { meses: 2, inicio: null, fim: null, valor: 6000, status: "ativo" },
  ]);
  assert.equal(totalContratadoDoContrato(c), 15000 + 5 * 300);
});
