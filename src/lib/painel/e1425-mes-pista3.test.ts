import { test } from "node:test";
import assert from "node:assert/strict";
import { contratadoNoMes, noitesNoMes, taxaNoMes, type ContratoParaDinheiro } from "./dinheiro-dono.ts";

/* E1425 (cabeça 70f29fd6, as decisões do coordenador) — mordida da Pista 3: as bordas do mês corrente. */
const contrato = (extra: Partial<ContratoParaDinheiro> = {}): ContratoParaDinheiro => ({
  id: "c1",
  status: "ativo",
  assinadoPelasDuas: true,
  prazoTotalDias: 90,
  blocos: [{ meses: 3, inicio: "2027-01-01", fim: "2027-03-31", valor: 9000, status: "ativo" }],
  proposta: null,
  congeladas: null,
  encerradoEm: null,
  parcelasTaxa: [],
  taxaFechamento: null,
  ...extra,
});

test("P3-M1 — uma noite só no mês conta (encerrado no dia 2: a noite do dia 1)", () => {
  const c = contrato({ status: "encerrado_sem_renovacao", encerradoEm: "2027-02-02T03:00:00Z" });
  assert.equal(noitesNoMes(c, "2027-02"), 1);
  assert.equal(contratadoNoMes(c, "2027-02"), 107.14, "3.000 × 1 ÷ 28");
  const umaNoite = contrato({ blocos: [{ meses: 1, inicio: "2027-01-31", fim: "2027-01-31", valor: 3100, status: "ativo" }], prazoTotalDias: 1 });
  assert.equal(noitesNoMes(umaNoite, "2027-01"), 1, "bloco de uma noite");
});

test("P3-M2 — com parcelas da taxa mensal, elas mandam, mesmo que haja valor de fechamento", () => {
  const c = contrato({ parcelasTaxa: [{ venceEm: "2027-01-01", taxa: 300 }], taxaFechamento: 900 });
  assert.equal(taxaNoMes(c, "2027-01"), 300);
  assert.equal(taxaNoMes(c, "2027-02"), 0);
});

test("P3-M3 — o rateio da taxa única conta TODAS as noites do contrato, também as dos meses anteriores; as partes somam o valor", () => {
  const c = contrato({ blocos: [{ meses: 2, inicio: "2026-11-16", fim: "2027-01-15", valor: 6000, status: "ativo" }], prazoTotalDias: 61, taxaFechamento: 610 });
  const partes = ["2026-11", "2026-12", "2027-01"].map((m) => taxaNoMes(c, m));
  assert.deepEqual(partes, [150, 310, 150], "610 × 15/61, × 31/61, × 15/61");
  assert.equal(partes.reduce((s, p) => s + (p ?? 0), 0), 610);
});
