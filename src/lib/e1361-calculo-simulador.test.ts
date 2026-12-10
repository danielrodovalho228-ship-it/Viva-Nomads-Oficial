/*
  E1361 (parte do CÁLCULO) — o simulador do imóvel:
   C  três cenários com as premissas à vista: cada cenário diz o que muda (ocupação, tempo vazio entre contratos e
      variação do valor). Nada de número inventado: a ocupação anda os ±2 meses de sempre, o vazio entre contratos
      sai da ocupação e do prazo que o dono digitou, e a variação do valor é um campo do dono (vazio = o valor não varia).
   P  o ponto em que a mobília se paga (mês, e ano/mês do ano), a mesma conta do payback.
   T  a tabela acumulada ano a ano (mobiliado × tradicional × diferença), na tela e no PDF.
   E  o exemplo preenchido e editável — e o exemplo nunca entra no anúncio.
  Roda: node --test src/lib/e1361-calculo-simulador.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { ANOS_MAX_TABELA, calcularImovel, cenariosDoDono, entradaVazia, premissasDoCenario, type EntradaImovel } from "./calculo-imovel.ts";
import { simularROI, simularRentabilidade, PADROES_TRADICIONAL } from "./simulador.ts";
import { AVISO_EXEMPLO, entradaDoExemplo } from "./exemplo-simulador.ts";
import { htmlSimulacao } from "./print-simulacao.ts";

const RAIZ = new URL("../", import.meta.url).pathname;
const TELA = readFileSync(new URL("../app/(dashboard)/dashboard/simulador/page.tsx", import.meta.url), "utf8");
// E1362 (compartilhamento): a folha do PDF passou da tela para a lib (a mesma folha do link compartilhado).
const FOLHA = readFileSync(new URL("./simulador-compartilhar.ts", import.meta.url), "utf8");
const com = (p: Partial<EntradaImovel>): EntradaImovel => ({ ...entradaVazia(), ...p, tradicional: { ...entradaVazia().tradicional, ...(p.tradicional ?? {}) } });
const TRAD = { valorMensal: 1800, mesesVazios: 1, taxaAdmPct: 10, intermediacaoACadaMeses: 30 };

test("C1: os três cenários mostram a ocupação e o valor de cada um; variação vazia = o valor do dono nos três", () => {
  const sem = calcularImovel(com({ valorMensal: 3000, mesesOcupados: 10, prazoMedioMeses: 3 }), 0.12);
  assert.deepEqual(sem.cenarios.map((c) => c.mesesOcupados), [8, 10, 12]);
  assert.deepEqual(sem.cenarios.map((c) => c.valorMensal), [3000, 3000, 3000], "nada inventado: sem variação digitada, o valor não muda");
  const com10 = calcularImovel(com({ valorMensal: 3000, mesesOcupados: 10, prazoMedioMeses: 3, variacaoValorPct: 10 }), 0.12);
  assert.deepEqual(com10.cenarios.map((c) => c.valorMensal), [2700, 3000, 3300]);
  // R$ inteiros: 3.333 × 7% = 233,31 → 3.100 e 3.566.
  const r = calcularImovel(com({ valorMensal: 3333, mesesOcupados: 6, variacaoValorPct: 7 }), 0.12);
  assert.deepEqual(r.cenarios.map((c) => c.valorMensal), [3100, 3333, 3566]);
  assert.deepEqual(cenariosDoDono(10, 0).map((c) => c.fatorValor), [1, 1, 1]);
  assert.deepEqual(cenariosDoDono(10, 0.1).map((c) => c.fatorValor), [0.9, 1, 1.1]);
});

test("C2: o tempo vazio entre contratos sai da ocupação e do prazo digitados (sem prazo, não há número)", () => {
  const vazio = (m: number, prazo: number) => calcularImovel(com({ valorMensal: 3000, mesesOcupados: m, prazoMedioMeses: prazo }), 0.12).cenarios[1].vazioEntreContratosMeses;
  // 10 meses ocupados em contratos de 3 = 3,33 contratos; 2 meses vazios ÷ 3,33 trocas = 0,6 mês por troca.
  assert.equal(vazio(10, 3), 0.6);
  assert.equal(vazio(12, 3), 0);
  assert.equal(vazio(10, 0), null, "prazo não informado: nada de número");
  // Menos de 1 contrato no ano: o vazio do ano é uma troca só (não 30 meses).
  assert.equal(vazio(2, 6), 10);
  const cen = calcularImovel(com({ valorMensal: 3000, mesesOcupados: 10, prazoMedioMeses: 2 }), 0.12).cenarios;
  assert.deepEqual(cen.map((c) => c.vazioEntreContratosMeses), [1, 0.4, 0]);
});

test("C3: líquida e payback de cada cenário são a MESMA conta do simulador, com o valor e a ocupação do cenário", () => {
  const e = com({ valorMensal: 3000, mesesOcupados: 10, prazoMedioMeses: 3, contas: 400, investimentoMobilia: 25000, reposicaoPct: 10, variacaoValorPct: 10, tradicional: TRAD });
  const r = calcularImovel(e, 0.12);
  for (const c of r.cenarios) {
    const rent = simularRentabilidade({ aluguelMensal: c.valorMensal, condoIptu: 0, contas: 400, mesesOcupados: c.mesesOcupados, prazoMedioMeses: 3, investimentoMobilia: 25000, reposicaoAnualPct: 0.1 }, 0.12, 0);
    assert.equal(c.liquidaAnual, rent.receitaLiquidaAnual, c.nome);
    const roi = simularROI({ investimentoMobiliar: 25000, aluguelVazio: 1800, aluguelMobiliado: c.valorMensal, contasMensais: 400, reposicaoAnualPct: 0.1, mesesOcupados: c.mesesOcupados, prazoMedioMeses: 3, mesesVaziosTradicional: 1, taxaAdmTradicional: 0.1, intermediacaoACadaMeses: 30 }, 0.12, 0);
    assert.equal(c.ganhoAdicionalAnual, roi.ganhoAdicionalAnual, c.nome);
    assert.equal(c.paybackMeses, roi.paybackMeses, c.nome);
  }
  assert.ok(r.cenarios[0].liquidaAnual < r.cenarios[1].liquidaAnual && r.cenarios[1].liquidaAnual < r.cenarios[2].liquidaAnual);
  // O Realista é o resultado principal.
  assert.equal(r.cenarios[1].liquidaAnual, r.rentabilidade.receitaLiquidaAnual);
  assert.equal(r.cenarios[1].paybackMeses, r.comparacao!.paybackMeses);
  // Sem o tradicional, não há ganho nem payback por cenário.
  const sem = calcularImovel(com({ valorMensal: 3000, mesesOcupados: 10, investimentoMobilia: 25000 }), 0.12);
  assert.deepEqual(sem.cenarios.map((c) => [c.ganhoAdicionalAnual, c.paybackMeses]), [[null, null], [null, null], [null, null]]);
});

test("C4: as premissas de cada cenário dizem o que muda — ocupação, vazio entre contratos e valor", () => {
  const r = calcularImovel(com({ valorMensal: 3000, mesesOcupados: 10, prazoMedioMeses: 3, variacaoValorPct: 10 }), 0.12);
  const [c, re, o] = r.cenarios.map((x) => premissasDoCenario(x, r.cenarios[1]));
  assert.equal(c.length, 3);
  assert.match(c[0], /^Ocupação: 8 meses por ano \(2 a menos que o seu número\)$/);
  assert.match(re[0], /^Ocupação: 10 meses por ano \(o seu número\)$/);
  assert.match(o[0], /^Ocupação: 12 meses por ano \(2 a mais que o seu número\)$/);
  assert.match(c[1], /^Vazio entre contratos: ≈ 1,5 mês por troca$/);
  assert.match(o[1], /^Vazio entre contratos: nenhum$/);
  // Pista 3: 2 meses é plural.
  const dois = calcularImovel(com({ valorMensal: 3000, mesesOcupados: 10, prazoMedioMeses: 10 }), 0.12);
  assert.match(premissasDoCenario(dois.cenarios[1], dois.cenarios[1])[1], /^Vazio entre contratos: ≈ 2(,0)? meses por troca$/);
  assert.match(c[2], /^Valor mensal: R\$\s?2\.700 \(10% abaixo do seu valor\)$/);
  assert.match(re[2], /^Valor mensal: R\$\s?3\.000 \(o seu valor\)$/);
  assert.match(o[2], /^Valor mensal: R\$\s?3\.300 \(10% acima do seu valor\)$/);
  // Sem prazo e sem variação: as premissas dizem isso, sem número inventado.
  const s = calcularImovel(com({ valorMensal: 3000, mesesOcupados: 10 }), 0.12);
  const p = premissasDoCenario(s.cenarios[0], s.cenarios[1]);
  assert.match(p[1], /^Vazio entre contratos: informe o prazo médio por contrato$/);
  assert.match(p[2], /^Valor mensal: R\$\s?3\.000 \(o seu valor; sem variação informada\)$/);
  // Ocupação no teto: o Otimista que não sobe diz que é o seu número.
  const t = calcularImovel(com({ valorMensal: 3000, mesesOcupados: 12 }), 0.12);
  assert.match(premissasDoCenario(t.cenarios[2], t.cenarios[1])[0], /^Ocupação: 12 meses por ano \(o seu número\)$/);
});

test("P1: o ponto em que a mobília se paga — mês, ano e mês do ano, pela conta do payback", () => {
  const e = com({ valorMensal: 3000, mesesOcupados: 10, contas: 400, investimentoMobilia: 25000, reposicaoPct: 10, tradicional: TRAD });
  const r = calcularImovel(e, 0.12);
  const pb = r.comparacao!.paybackMeses!;
  assert.ok(pb > 12, "caso de prova com payback acima de um ano");
  assert.deepEqual(r.mobiliaSePaga, { meses: pb, ano: Math.ceil(pb / 12), mesDoAno: pb - (Math.ceil(pb / 12) - 1) * 12 });
  // 25 meses = 1.º mês do ano 3; 12 = 12.º mês do ano 1.
  // Sem reposição, o ganho não depende do investimento: investir o ganho de um ano = 12 meses.
  const e0 = com({ ...e, reposicaoPct: 0 });
  const caso = (invest: number) => calcularImovel(com({ ...e0, investimentoMobilia: invest }), 0.12).mobiliaSePaga;
  const ganhoAno = calcularImovel(e0, 0.12).comparacao!.ganhoAdicionalAnual;
  assert.deepEqual(caso(ganhoAno), { meses: 12, ano: 1, mesDoAno: 12 });
  assert.deepEqual(caso(ganhoAno + 1), { meses: 13, ano: 2, mesDoAno: 1 });
  assert.deepEqual(caso(0), { meses: 0, ano: 0, mesDoAno: 0 }, "sem investimento: imediato");
  // Sem tradicional, ou o mobiliado não rende mais: não se paga (null).
  assert.equal(calcularImovel(com({ valorMensal: 3000, mesesOcupados: 10, investimentoMobilia: 25000 }), 0.12).mobiliaSePaga, null);
  assert.equal(calcularImovel(com({ ...e, valorMensal: 1000 }), 0.12).mobiliaSePaga, null);
});

test("T1: a tabela acumulada ano a ano — mobiliado (menos o investimento) × tradicional × diferença, até a mobília se pagar", () => {
  const e = com({ valorMensal: 3000, mesesOcupados: 10, contas: 400, investimentoMobilia: 25000, reposicaoPct: 10, tradicional: TRAD });
  const r = calcularImovel(e, 0.12);
  const c = r.comparacao!;
  assert.equal(r.tabelaAcumulada.length, Math.max(3, Math.ceil(c.paybackMeses! / 12)));
  r.tabelaAcumulada.forEach((l, i) => {
    assert.equal(l.ano, i + 1);
    assert.equal(l.mobiliado, Math.round(c.netMobiliadoAnual * l.ano - 25000));
    assert.equal(l.tradicional, Math.round(c.netVazioAnual * l.ano));
    assert.equal(l.diferenca, l.mobiliado - l.tradicional);
    assert.equal(l.sePagou, l.diferenca >= 0);
  });
  // A primeira linha que se pagou é o ano do ponto em que a mobília se paga.
  assert.equal(r.tabelaAcumulada.findIndex((l) => l.sePagou) + 1, r.mobiliaSePaga!.ano);
  // Os 3 primeiros anos são os do gráfico.
  assert.deepEqual(r.tabelaAcumulada.slice(0, 3).map((l) => [l.mobiliado, l.tradicional]), c.acumulado.map((a) => [a.mobiliado, a.vazio]));
  // Payback longo: a tabela vai até ao ano em que se paga, com teto.
  const longo = calcularImovel(com({ ...e, investimentoMobilia: 90000 }), 0.12);
  assert.equal(longo.tabelaAcumulada.length, Math.min(ANOS_MAX_TABELA, Math.ceil(longo.comparacao!.paybackMeses! / 12)));
  assert.ok(longo.tabelaAcumulada.length > 3);
  const nunca = calcularImovel(com({ ...e, investimentoMobilia: 9_000_000 }), 0.12);
  assert.equal(nunca.tabelaAcumulada.length, ANOS_MAX_TABELA);
  // Sem tradicional: sem tabela.
  assert.deepEqual(calcularImovel(com({ valorMensal: 3000, mesesOcupados: 10 }), 0.12).tabelaAcumulada, []);
  // Pista 3: o teto declarado é 10 anos; o mínimo de 3 anos vale também quando a mobília se paga no 1.º ano.
  assert.equal(ANOS_MAX_TABELA, 10, "teto da tabela: 10 anos");
  const curto = calcularImovel(com({ ...e, reposicaoPct: 0, investimentoMobilia: 1000 }), 0.12);
  assert.ok(curto.comparacao!.paybackMeses! <= 12, "caso de prova: paga-se no 1.º ano");
  assert.equal(curto.tabelaAcumulada.length, 3, "mínimo de 3 anos");
  // Pago exato (diferença 0 no fim do ano): esse ano já conta como pago e casa com o ponto em que a mobília se paga.
  const e0 = com({ ...e, reposicaoPct: 0 });
  const ganhoAno = calcularImovel(e0, 0.12).comparacao!.ganhoAdicionalAnual;
  const exato = calcularImovel(com({ ...e0, investimentoMobilia: ganhoAno }), 0.12);
  assert.equal(exato.tabelaAcumulada[0].diferenca, 0);
  assert.equal(exato.tabelaAcumulada[0].sePagou, true, "diferença 0 = já se pagou");
  assert.equal(exato.tabelaAcumulada.findIndex((l) => l.sePagou) + 1, exato.mobiliaSePaga!.ano);
});

test("T2: a saída da tabela acumulada no PDF", () => {
  const html = htmlSimulacao({
    titulo: "Simulação do imóvel",
    entradas: [],
    resultados: [],
    acumulado: { cabecalho: ["Ano", "Mobiliado", "Tradicional", "Diferença"], linhas: [["Ano 1", "R$ 1", "R$ 2", "− R$ 1"]] },
  });
  assert.match(html, /<h2>Acumulado ano a ano<\/h2>/);
  assert.match(html, /<th>Mobiliado<\/th>/);
  assert.match(html, /<td>− R\$ 1<\/td>/);
  assert.doesNotMatch(htmlSimulacao({ titulo: "x", entradas: [], resultados: [] }), /Acumulado ano a ano/);
});

test("E1: o exemplo vem preenchido, calcula tudo (cenários, payback, tabela) e é uma cópia editável", () => {
  const a = entradaDoExemplo();
  const r = calcularImovel(a, 0.12);
  assert.equal(r.pronto, true);
  assert.ok(r.comparacao && r.mobiliaSePaga && r.tabelaAcumulada.length >= 3);
  assert.ok(a.variacaoValorPct > 0 && a.prazoMedioMeses > 0, "o exemplo mostra as três premissas a mudar");
  // O tradicional do exemplo é o padrão que a casa já usa, não um número novo.
  assert.equal(a.tradicional.mesesVazios, PADROES_TRADICIONAL.mesesVazios);
  assert.equal(a.tradicional.taxaAdmPct, PADROES_TRADICIONAL.taxaAdm * 100);
  assert.equal(a.tradicional.intermediacaoACadaMeses, PADROES_TRADICIONAL.intermediacaoACadaMeses);
  // Editável sem estragar o exemplo seguinte.
  a.valorMensal = 1;
  a.tradicional.valorMensal = 1;
  assert.notEqual(entradaDoExemplo().valorMensal, 1);
  assert.notEqual(entradaDoExemplo().tradicional.valorMensal, 1);
  assert.match(AVISO_EXEMPLO, /exemplo/i);
  assert.match(AVISO_EXEMPLO, /anúncio/);
});

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? arquivos(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });
}

test("E2: o exemplo nunca entra no anúncio — só a tela do simulador lê o exemplo, e a tela não leva números para fora", () => {
  const quem = arquivos(RAIZ)
    .filter((p) => !/\.test\.tsx?$/.test(p))
    .filter((p) => /exemplo-simulador/.test(readFileSync(p, "utf8")))
    .map((p) => p.slice(RAIZ.length));
  assert.deepEqual(quem.sort(), ["app/(dashboard)/dashboard/simulador/page.tsx"]);
  // A tela não guarda nem passa a entrada adiante (nada de armazenamento nem de parâmetros no link de anunciar).
  assert.doesNotMatch(TELA, /localStorage|sessionStorage|router\.push|searchParams/);
  const links = [...TELA.matchAll(/href=\{?["'`]([^"'`]+)["'`]/g)].map((m) => m[1]);
  assert.ok(links.includes("/dashboard/imoveis/novo"));
  assert.ok(links.every((h) => !h.includes("?")), `links sem parâmetros: ${links.join(", ")}`);
  // Asserção alterada (E1361, perna de desenho — Gerente 09/12/2026, mockup aprovado): a tela abre com o exemplo
  // preenchido e editável, com o aviso; antes começava vazia e o exemplo entrava por clique.
  assert.match(TELA, /useState<EntradaImovel>\(entradaDoExemplo\)/);
});

test("S1: a tela mostra o botão do exemplo com o aviso, a variação do valor, as premissas, o ponto em que se paga e a tabela", () => {
  assert.match(TELA, /data-testid="sim-exemplo"/);
  assert.match(TELA, /onClick=\{usarExemplo\}/);
  assert.match(TELA, /setE\(entradaDoExemplo\(\)\)/);
  assert.match(TELA, /\{exemplo && \(/);
  assert.match(TELA, /data-testid="sim-exemplo-aviso"/);
  assert.match(TELA, /\{AVISO_EXEMPLO\}/);
  assert.match(TELA, /data-testid="sim-limpar"/);
  assert.match(TELA, /setE\(entradaVazia\(\)\)/);
  assert.match(TELA, /testid="sim-variacao-valor"/);
  assert.match(TELA, /data-testid="sim-cenario-premissas"/);
  assert.match(TELA, /premissasDoCenario\(c, calc\.cenarios\[1\]\)/);
  // As premissas desenham-se em cada cartão de cenário (não só no PDF).
  assert.match(TELA, /data-testid="sim-cenario-premissas">\s*\{premissasDoCenario\(c, calc\.cenarios\[1\]\)\.map\(\(t\) => \(\s*<li key=\{t\}>\{t\}<\/li>/);
  assert.match(TELA, /data-testid="sim-mobilia-se-paga"/);
  assert.match(TELA, /calc\.mobiliaSePaga/);
  assert.match(TELA, /data-testid="sim-acumulado-tabela"/);
  assert.match(TELA, /calc\.tabelaAcumulada\.map/);
  // Asserção alterada (E1362, 10/12): a folha do PDF (com o acumulado) é montada na lib, a mesma do link compartilhado.
  assert.match(FOLHA, /acumulado: calc\.tabelaAcumulada\.length/);
  assert.match(TELA, /imprimirSimulacao\(folha\)/);
  // O PDF do exemplo diz que é exemplo.
  // Asserção alterada (E1362, 10/12): o título sai da folha montada na lib; a tela passa o `exemplo` para ela.
  assert.match(FOLHA, /titulo: exemplo \? TITULO_EXEMPLO : TITULO_IMOVEL/);
  assert.match(FOLHA, /export const TITULO_EXEMPLO = "Simulação de exemplo";/);
  assert.match(FOLHA, /export const TITULO_IMOVEL = "Simulação do imóvel";/);
  // Asserção alterada (E1362, 10/12): a folha leva também o CDI usado (ponto 5 do Gerente).
  assert.match(TELA, /folhaDaSimulacao\(e, imoveisAtivos, exemplo, cdiDaFolha\)/);
});
