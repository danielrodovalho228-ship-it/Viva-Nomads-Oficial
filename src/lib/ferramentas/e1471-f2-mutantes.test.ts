/*
  Cura da Pista 3 (#4665, mordida em f7f32b5e): as contas de decidir.ts estavam certas, mas sem guarda — 7 de 15
  mutantes sobreviviam. Um caso por mutante vivo:
   D12 o total da PJ sem o custo da empresa · D5 o ano sem a reposição da mobília · D4 as contas incluídas que não saem
   do mês · D13 a diferença com sinal · D14 a alíquota PJ com receita 0 · D10 a curva que acaba no payback ·
   D15 0 imóveis sem o mínimo de 1.
  Roda: node --test src/lib/ferramentas/e1471-f2-mutantes.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularImovel, entradaVazia, type EntradaImovel } from "../calculo-imovel.ts";
import { simulateTax } from "../tax.ts";
import { anoMesAMes, curvaDaMobilia, escadaDaTaxa, impostosPFPJ, type EntradaImpostos } from "./decidir.ts";

const entrada = (o: Partial<EntradaImovel> = {}): EntradaImovel => ({
  ...entradaVazia(),
  valorMensal: 4000,
  condoIptu: 600,
  mesesOcupados: 9,
  prazoMedioMeses: 3,
  investimentoMobilia: 18000,
  tradicional: { valorMensal: 2500, mesesVazios: 1, taxaAdmPct: 10, intermediacaoACadaMeses: 30 },
  ...o,
});
const somaDoAno = (e: EntradaImovel) => anoMesAMes(e, 0.12).reduce((t, m) => t + m.valor, 0);
const liquido = (e: EntradaImovel) => calcularImovel(e, 0.12).rentabilidade.receitaLiquidaAnual;

test("M-D5 com reposição da mobília, a soma dos 12 meses continua a ser o líquido do ano", () => {
  const e = entrada({ reposicaoPct: 10 });
  assert.ok(calcularImovel(e, 0.12).rentabilidade.reposicaoAnual > 0, "o caso tem reposição");
  assert.ok(Math.abs(somaDoAno(e) - liquido(e)) <= 12, `soma ${somaDoAno(e)} ≈ líquido ${liquido(e)}`);
});

test("M-D4 com as contas incluídas no valor, elas saem de cada mês ocupado e a soma bate com o líquido", () => {
  const e = entrada({ contas: 350, contasCobranca: "incluido" });
  assert.ok(Math.abs(somaDoAno(e) - liquido(e)) <= 12, `soma ${somaDoAno(e)} ≈ líquido ${liquido(e)}`);
  const separadas = anoMesAMes(entrada({ contas: 350, contasCobranca: "aparte" }), 0.12);
  assert.equal(separadas[0].valor - anoMesAMes(e, 0.12)[0].valor, 350);
});

const imp = (o: Partial<EntradaImpostos> = {}): EntradaImpostos => ({ valorMensal: 6000, imoveis: 2, deducoesMensais: 0, outrosRendimentosMensais: 0, custoEmpresaAnual: 4800, ...o });

test("M-D12 o total da PJ (linha e barra) é o imposto MAIS o custo da empresa que o dono digitou", () => {
  const e = imp();
  const t = simulateTax({ monthlyRent: 6000, propertyCount: 2, monthlyDeductions: 0, otherMonthlyIncome: 0, pjAnnualCost: 4800 });
  const r = impostosPFPJ(e);
  const total = r.linhas.find((l) => l.id === "total")!;
  assert.equal(total.pj, t.pjAnnualTax + t.pjAnnualCost);
  assert.equal(r.barras.pj, t.pjAnnualTax + t.pjAnnualCost);
  assert.equal(r.barras.pj - impostosPFPJ(imp({ custoEmpresaAnual: 0 })).barras.pj, 4800);
});

test("M-D13 quando compensa a PF, a diferença é positiva (nunca 'poupa −R$')", () => {
  const r = impostosPFPJ(imp({ valorMensal: 1500, imoveis: 1, custoEmpresaAnual: 6000 }));
  assert.equal(r.compensa, "pf");
  assert.ok(r.diferencaAnual > 0);
  assert.equal(r.diferencaAnual, r.barras.pj - r.barras.pf);
});

test("M-D14 sem receita, a alíquota efetiva da PJ é 0", () => {
  const r = impostosPFPJ(imp({ valorMensal: 0 }));
  assert.equal(r.linhas.find((l) => l.id === "aliquota")!.pj, 0);
});

test("M-D10 a curva da mobília segue 6 meses depois do mês em que se paga", () => {
  const e = entrada();
  const c = calcularImovel(e, 0.12);
  const cmp = c.comparacao!;
  assert.ok(cmp.paybackMeses !== null && cmp.paybackMeses + 6 > 12, `payback ${cmp.paybackMeses} passa de 6 meses`);
  const curva = curvaDaMobilia(cmp, e.investimentoMobilia)!;
  assert.equal(curva.pontos.at(-1)!.mes, cmp.paybackMeses! + 6);
});

test("M-D15 0 imóveis lê-se como 1 (a escada nunca diz '0 imóveis ativos')", () => {
  assert.deepEqual(escadaDaTaxa(0), escadaDaTaxa(1));
  assert.match(escadaDaTaxa(0).frase, /^Com 1 imóvel ativo,/);
});
