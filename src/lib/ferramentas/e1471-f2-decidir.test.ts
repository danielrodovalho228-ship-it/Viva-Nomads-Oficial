/*
  E1471, fatia 2 (ferramentas do proprietário, mockups aprovados em 12/12/2026): as de decidir.
   • Simulador: o gráfico do ano mês a mês (os meses vazios à vista) e a escada da taxa dita.
   • Retorno da mobília: a curva de quando se paga — a MESMA conta do payback do simulador (calculo-imovel.ts).
   • Impostos PF ou PJ: a cara nova da ferramenta que já existe (lib/tax.ts), com a tabela e as barras, marcada como
     estimativa e com o aviso do contador. A camada IBS/CBS NÃO entra (E1268 estacionado).
  Os números saem só do que o dono digita ou do anúncio dele — nunca de médias de outros.
  Vermelho antes (sem decidir.ts: o import cai; as telas não têm o que se procura); verde depois.
  Roda: node --test src/lib/ferramentas/e1471-f2-decidir.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { calcularImovel, entradaVazia, type EntradaImovel } from "../calculo-imovel.ts";

const decidir = () => import("./decidir.ts");
const RAIZ = new URL("../../../", import.meta.url);
const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, RAIZ), "utf8"));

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

/* ── Simulador: o ano mês a mês ── */

test("D1 o ano mês a mês: 12 meses, os ocupados primeiro, os vazios à vista — e a soma é o líquido do ano", async () => {
  const { anoMesAMes } = await decidir();
  const e = entrada();
  const r = calcularImovel(e, 0.12).rentabilidade;
  const meses = anoMesAMes(e, 0.12);
  assert.equal(meses.length, 12);
  assert.deepEqual(meses.map((m) => m.rotulo), ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]);
  assert.deepEqual(meses.map((m) => m.vazio), [false, false, false, false, false, false, false, false, false, true, true, true]);
  const soma = meses.reduce((t, m) => t + m.valor, 0);
  assert.ok(Math.abs(soma - r.receitaLiquidaAnual) <= 12, `soma ${soma} ≈ líquido ${r.receitaLiquidaAnual}`);
  // O mês vazio continua a pagar o que é do dono (condomínio/IPTU à parte): valor ≤ 0, nunca escondido.
  for (const m of meses.filter((x) => x.vazio)) assert.ok(m.valor <= 0);
  // Sem nada digitado: 12 meses vazios, nenhum número inventado.
  assert.ok(anoMesAMes(entradaVazia(), 0.12).every((m) => m.vazio && m.valor === 0));
  // Condomínio incluído no valor: o dono paga-o todos os meses — o líquido do ano continua a ser a soma.
  const inc = entrada({ condoCobranca: "incluido" });
  const somaInc = anoMesAMes(inc, 0.12).reduce((t, m) => t + m.valor, 0);
  assert.ok(Math.abs(somaInc - calcularImovel(inc, 0.12).rentabilidade.receitaLiquidaAnual) <= 12);
});

test("D2 a escada da taxa, dita: os degraus publicados, o do dono marcado, a frase do próximo — sem % a partir de 20", async () => {
  const { escadaDaTaxa } = await decidir();
  const e1 = escadaDaTaxa(1);
  // Os rótulos e as taxas públicas da regra (ORDEM-DUET-534): a escada publicada acaba em 16–19; a partir de 20, combinada.
  assert.deepEqual(e1.degraus.map((d) => [d.rotulo, d.taxa]), [["1–2 imóveis", "12%"], ["3–5 imóveis", "10%"], ["6–15 imóveis", "8%"], ["16–19 imóveis", "6%"], ["20 imóveis ou mais", "Condição combinada com a Viva"]]);
  assert.deepEqual(e1.degraus.map((d) => d.atual), [true, false, false, false, false]);
  assert.equal(e1.frase, "Com 1 imóvel ativo, a taxa de serviço é de 12% por contrato fechado. Com mais 2, cai para 10%.");
  assert.equal(escadaDaTaxa(4).frase, "Com 4 imóveis ativos, a taxa de serviço é de 10% por contrato fechado. Com mais 2, cai para 8%.");
  assert.equal(escadaDaTaxa(17).frase, "Com 17 imóveis ativos, a taxa de serviço é de 6% por contrato fechado. A partir de 20 imóveis, a condição é combinada com a Viva.");
  const e20 = escadaDaTaxa(20);
  assert.equal(e20.frase, "Com 20 imóveis ativos, a condição é combinada com a Viva.");
  assert.deepEqual(e20.degraus.map((d) => d.atual), [false, false, false, false, true]);
  assert.doesNotMatch(e20.frase, /%/, "nenhum percentual prometido a partir de 20");
});

/* ── Retorno da mobília: a curva ── */

test("D3 a curva da mobília é a conta do payback do simulador: paga no mesmo mês, começa no investimento", async () => {
  const { curvaDaMobilia } = await decidir();
  const e = entrada();
  const calc = calcularImovel(e, 0.12);
  const c = curvaDaMobilia(calc.comparacao, e.investimentoMobilia);
  assert.ok(c && calc.mobiliaSePaga);
  assert.equal(c.pagaNoMes, calc.mobiliaSePaga.meses, "o mesmo mês do simulador");
  assert.equal(c.pontos[0].mes, 0);
  assert.equal(c.pontos[0].acumulado, -18000);
  assert.ok(c.pontos[c.pagaNoMes].acumulado >= 0 && c.pontos[c.pagaNoMes - 1].acumulado < 0, "cruza o zero no mês em que se paga");
  assert.ok(c.pontos.length - 1 >= Math.max(12, c.pagaNoMes), "mostra pelo menos o ano e o mês em que se paga");
  // Não se paga (o mobiliado rende menos): curva sem mês de pagar; sem tradicional digitado: nada a desenhar.
  const nao = calcularImovel(entrada({ valorMensal: 2000 }), 0.12);
  assert.equal(curvaDaMobilia(nao.comparacao, 18000)?.pagaNoMes ?? null, null);
  assert.equal(curvaDaMobilia(calcularImovel(entrada({ tradicional: { valorMensal: 0, mesesVazios: 0, taxaAdmPct: 0, intermediacaoACadaMeses: 0 } }), 0.12).comparacao, 18000), null);
});

/* ── Impostos PF ou PJ ── */

test("D4 impostos PF ou PJ: a conta que já existe (lib/tax.ts), em tabela e barras, estimativa, sem IBS/CBS", async () => {
  const { impostosPFPJ, AVISO_CONTADOR } = await decidir();
  const r = impostosPFPJ({ valorMensal: 8000, imoveis: 2, deducoesMensais: 600, outrosRendimentosMensais: 0, custoEmpresaAnual: 3600 });
  assert.equal(r.estimativa, true);
  assert.deepEqual(r.linhas.map((l) => l.id), ["receita", "imposto", "aliquota", "custoEmpresa", "total"]);
  const total = r.linhas.find((l) => l.id === "total")!;
  assert.equal(total.pf, r.barras.pf);
  assert.equal(total.pj, r.barras.pj);
  assert.ok(r.barras.pj >= 3600, "a PJ soma o custo de manter a empresa (o que o dono digitou)");
  assert.ok(["pf", "pj"].includes(r.compensa));
  assert.match(AVISO_CONTADOR, /estimativa/i);
  assert.match(AVISO_CONTADOR, /contador/i);
  // A camada IBS/CBS fica fora: nem no texto do aviso, nem na tabela.
  assert.doesNotMatch(JSON.stringify(r) + AVISO_CONTADOR, /IBS|CBS/);
});

/* ── As telas ── */

test("D5 o simulador desenha o ano mês a mês e a escada da taxa dita", () => {
  const s = ler("src/app/(dashboard)/dashboard/simulador/page.tsx");
  assert.match(s, /<GraficoAnoMesAMes meses=\{anoMesAMes\(e, faixa\.taxa\)\} \/>/);
  assert.match(s, /<EscadaDaTaxa escada=\{escadaDaTaxa\(imoveisAtivos\)\} \/>/);
  const g = ler("src/components/ferramentas/graficos.tsx");
  assert.match(g, /data-testid="grafico-ano"/);
  assert.match(g, /data-vazio=\{m\.vazio \? "sim" : "nao"\}/);
  assert.match(g, /mês vazio/);
});

// ASSERÇÃO ALTERADA (Pista 4, ronda 7: a tela 3 do mockup é o nível, o custo e o aluguel a mais, com barras
// acumuladas — não a comparação completa com o tradicional, que segue no Simulador; a curva continua em graficos.tsx).
test("D6 a tela do retorno da mobília existe, faz a conta do retorno e desenha as barras acumuladas", () => {
  const p = "src/app/(dashboard)/dashboard/mobilia/page.tsx";
  assert.ok(existsSync(new URL(p, RAIZ)), "falta a tela /dashboard/mobilia");
  const t = ler(p) + ler("src/app/(dashboard)/dashboard/mobilia/mobilia-client.tsx");
  assert.match(t, /retornoSimplesDaMobilia\(/);
  assert.match(t, /<BarrasDaMobilia /);
  assert.match(ler("src/components/ferramentas/graficos.tsx"), /data-testid="curva-mobilia"/);
});

test("D7 /dashboard/tributacao volta a ser a ferramenta dos impostos (a cara nova), marcada como estimativa", () => {
  const p = ler("src/app/(dashboard)/dashboard/tributacao/page.tsx") + ler("src/app/(dashboard)/dashboard/tributacao/impostos-client.tsx");
  assert.doesNotMatch(p, /permanentRedirect/);
  assert.match(p, /impostosPFPJ\(/);
  assert.match(p, /data-testid="impostos-tabela"/);
  assert.match(p, /data-testid="impostos-barras"/);
  assert.match(p, /Estimativa/);
  assert.match(p, /\{AVISO_CONTADOR\}/);
  assert.doesNotMatch(p, /IBS|CBS/);
});

// ASSERÇÃO ALTERADA (E1471 F5): as de decidir passam a abrir o grupo Análise e cálculo.
test("D8 as três de decidir novas entram na fonte única (o mesmo conjunto nos três caminhos)", async () => {
  const { FERRAMENTAS_DONO } = await import("../../config/ferramentas-dono.ts");
  const decidirIds = FERRAMENTAS_DONO.filter((f) => f.grupo === "analise").map((f) => f.id).slice(0, 4);
  assert.deepEqual(decidirIds, ["simulador", "mobilia", "impostos", "carteira"]);
  assert.equal(FERRAMENTAS_DONO.find((f) => f.id === "mobilia")?.href, "/dashboard/mobilia");
  assert.equal(FERRAMENTAS_DONO.find((f) => f.id === "impostos")?.href, "/dashboard/tributacao");
});
