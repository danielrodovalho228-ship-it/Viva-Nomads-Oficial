/*
  Cura da Pista 4 (ronda 4, mantida na ronda 7, #4665): as telas 2, 3 e 4 do mockup das ferramentas
  (ferramentas-proprietario-celular.html, d2/d3 no computador). O mockup abre com o RESULTADO já calculado e poucos
  campos; o real abria com o formulário e punha o resultado no fim.
   • Tela 2 Simulador: os 3 campos do topo e a caixa com os 4 números ao lado; "O ano, mês a mês"; "E a casa parada?";
     "Anunciar esta casa"; o formulário completo continua abaixo, em "Mais campos".
   • Tela 3 Retorno da mobília: o nível (Essencial · Conforto · Premium), o custo e o aluguel a mais (que o dono digita:
     não há fonte de custo por nível no código), "paga-se em N meses · em 3 anos, a mais R$ X", as barras acumuladas
     com o mês do retorno em destaque e a linha do custo, "Usar no meu anúncio" e "Ver o guia de mobília".
   • Tela 4 Impostos: "Impostos: PF ou PJ?", a tabela à vista desde o início (imposto do mês, como se paga, contador,
     sobra no ano), as barras da sobra com a diferença "a mais no ano" e o cartão "O que a Viva lhe dá para isso".
  Números só do que o dono digita ou do anúncio dele. Roda: node --test src/lib/ferramentas/e1471-f2-conformidade.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { impostosPFPJ, retornoSimplesDaMobilia } from "./decidir.ts";
import { simulateTax } from "../tax.ts";
import { FERRAMENTAS_DONO, ferramentasVisiveis } from "../../config/ferramentas-dono.ts";

const RAIZ = new URL("../../../", import.meta.url);
const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, RAIZ), "utf8"));
const SIM = "src/app/(dashboard)/dashboard/simulador/page.tsx";
const MOB = "src/app/(dashboard)/dashboard/mobilia/mobilia-client.tsx";
const IMP = "src/app/(dashboard)/dashboard/tributacao/impostos-client.tsx";

test("C1 a conta simples da mobília: o custo dividido pelo aluguel a mais; as barras acumulam o aluguel a mais", () => {
  const r = retornoSimplesDaMobilia({ custo: 18500, aluguelAMaisMes: 450 })!;
  assert.equal(r.pagaNoMes, 42, "18.500 ÷ 450 = 41,1 → paga-se no 42.º mês");
  assert.equal(r.emTresAnos, 16200, "450 × 36");
  assert.equal(r.custo, 18500);
  assert.equal(r.barras.at(-1)!.mes, 44, "mostra 2 meses depois do retorno");
  assert.equal(r.barras[0].mes, 1);
  assert.equal(r.barras[41].acumulado, 450 * 42);
  assert.deepEqual(r.barras.filter((b) => b.paga).map((b) => b.mes), [42], "só o mês do retorno fica em destaque");
  assert.equal(retornoSimplesDaMobilia({ custo: 1000, aluguelAMaisMes: 500 })!.barras.length, 12, "pelo menos um ano");
  // Sem os dois números, nada a mostrar — nenhum número que o dono não digitou.
  assert.equal(retornoSimplesDaMobilia({ custo: 0, aluguelAMaisMes: 450 }), null);
  assert.equal(retornoSimplesDaMobilia({ custo: 18500, aluguelAMaisMes: 0 }), null);
  assert.equal(retornoSimplesDaMobilia({ custo: Number.NaN, aluguelAMaisMes: 450 }), null);
});

test("C2 impostos: a sobra no ano de cada caminho, o imposto do mês e o contador do mês", () => {
  const e = { valorMensal: 9840, imoveis: 3, deducoesMensais: 0, outrosRendimentosMensais: 0, custoEmpresaAnual: 4800 };
  const t = simulateTax({ monthlyRent: 9840, propertyCount: 3, monthlyDeductions: 0, otherMonthlyIncome: 0, pjAnnualCost: 4800 });
  const r = impostosPFPJ(e);
  assert.equal(r.sobraNoAno.pf, t.annualRevenue - t.pfAnnualTax);
  assert.equal(r.sobraNoAno.pj, t.annualRevenue - t.pjAnnualTax - t.pjAnnualCost);
  assert.equal(Math.abs(r.sobraNoAno.pj - r.sobraNoAno.pf), r.diferencaAnual, "a diferença das sobras é a do ano");
  assert.equal(r.impostoMes.pf, Math.round(t.pfAnnualTax / 12));
  assert.equal(r.impostoMes.pj, Math.round(t.pjAnnualTax / 12));
  assert.equal(r.contadorMes, 400);
});

test("C3 tela 2: os 3 campos e a caixa dos 4 números no topo (lado a lado no computador), antes do formulário completo", () => {
  const s = ler(SIM);
  const topo = s.indexOf('data-testid="sim-rapido"');
  assert.ok(topo > 0, "falta o bloco do topo");
  assert.ok(topo < s.indexOf("<SimHero"), "o topo vem antes do resto");
  for (const id of ["sim-rapido-aluguel", "sim-rapido-meses", "sim-rapido-custos", "sim-rapido-resultado"]) assert.match(s, new RegExp(`testid(=|: )"${id}"`), id);
  for (const r of ["label=\"Valor mensal\"", "Meses ocupados por ano", "Custos seus por mês \\(condomínio, contas\\)", "Recebe por ano", "Custos do ano", "Sobra para si"]) assert.match(s, new RegExp(r), r);
  assert.match(s, /data-testid="sim-rapido"[^>]*lg:grid-cols-2|lg:grid-cols-2[^>]*data-testid="sim-rapido"/);
  // "O ano, mês a mês" sobe para logo depois do topo; o formulário completo fica em "Mais campos".
  const ano = s.indexOf('data-testid="sim-ano-e-escada"');
  const mais = s.indexOf('data-testid="sim-mais-campos"');
  assert.ok(ano > topo && ano < mais, "o ano mês a mês vem antes de Mais campos");
  assert.match(s, />\s*Mais campos\s*</);
  assert.ok(mais < s.indexOf("<SimHero"), "o formulário completo fica dentro de Mais campos");
});

test("C4 tela 2: 'E a casa parada?' com os números da conta e 'Anunciar esta casa'", () => {
  const s = ler(SIM);
  assert.match(s, /data-testid="sim-casa-parada"/);
  assert.match(s, /E a casa parada\?/);
  assert.match(s, /href="\/dashboard\/imoveis\/novo"[^>]*data-testid="sim-anunciar"|data-testid="sim-anunciar"[^>]*href="\/dashboard\/imoveis\/novo"/);
  assert.match(s, /Anunciar esta casa/);
  assert.match(s, /Não é promessa de ocupação: é a conta, à vista\./);
});

test("C5 tela 3: o nível, o custo e o aluguel a mais, o resumo, as barras com a linha do custo e os dois atalhos", () => {
  const m = ler(MOB);
  assert.match(m, /ROTULO_NIVEL/);
  assert.match(m, /NIVEIS\.map\(/);
  assert.match(m, /A que nível quer chegar\?/);
  for (const id of ["mobilia-nivel", "mobilia-custo", "mobilia-aluguel-a-mais", "mobilia-paga-em", "mobilia-tres-anos"]) assert.match(m, new RegExp(`testid(=|: )"${id}"`), id);
  assert.match(m, /retornoSimplesDaMobilia\(/);
  assert.match(m, /<BarrasDaMobilia /);
  const g = ler("src/components/ferramentas/graficos.tsx");
  assert.match(g, /data-testid="mobilia-barras"/);
  assert.match(g, /data-testid="mobilia-linha-custo"/);
  assert.match(g, /data-paga=\{b\.paga \? "sim" : "nao"\}/);
  assert.match(m, /href="\/dashboard\/imoveis"[^>]*>\s*Usar no meu anúncio/);
  assert.match(m, /href="\/guias\/checklist-imovel-mobiliado"[^>]*>\s*Ver o guia de mobília/);
  // Os campos começam vazios: não há custo por nível no código para pôr ali.
  assert.match(m, /useState\(0\)/);
});

test("C6 tela 4: 'Impostos: PF ou PJ?', a tabela à vista desde o início, a sobra em barras e o cartão dos recibos", () => {
  const p = ler(IMP) + ler("src/app/(dashboard)/dashboard/tributacao/page.tsx");
  // ASSERÇÃO ALTERADA (decisão do Gerente, 14/12): o nome vem da fonte única (o rótulo do cartão, "Impostos: PF ou PJ?").
  assert.match(p, /title=\{nomeDaFerramenta\("\/dashboard\/tributacao"\)\}/);
  assert.match(p, /title: nomeDaFerramenta\("\/dashboard\/tributacao"\)/);
  const i = ler(IMP);
  // A tabela não depende de "pronto": está no ecrã desde o início.
  const tabela = i.indexOf('data-testid="impostos-tabela"');
  assert.ok(tabela > 0);
  assert.ok(tabela < i.indexOf("{pronto ?"), "a tabela vem antes (e fora) do bloco que espera os números");
  for (const l of ["imposto-mes", "como-se-paga", "contador", "sobra"]) assert.match(i, new RegExp(`data-linha="${l}"`), l);
  for (const t of ["Carnê-leão, todo o mês", "Guia da empresa, todo o mês", "Não precisa", "Sobra no ano", "a mais no ano", "O que a Viva lhe dá para isso", "Estimativa para decidir, não é aconselhamento fiscal\\."]) assert.match(i, new RegExp(t), t);
  assert.match(i, /href="\/dashboard\/recibos"[^>]*>\s*Ver recibos e documentos/);
  // Com anúncio, os números saem dele (a renda das casas da conta); sem anúncio, os campos curtos ficam vazios.
  assert.match(i, /lerMeusAnuncios\(/);
});

test("C7 o texto regulado vence o mockup: nada de dinheiro que 'entra' ou fica 'guardado' na Viva", () => {
  for (const f of [SIM, MOB, IMP]) assert.doesNotMatch(ler(f), /entra na Viva|guardad[ao]s? na Viva/, f);
});

// Pista 4, ronda 7 do #4665: as entradas das três de decidir com os textos das telas 1 e 11 do mockup
// ("aluguel" do mockup vira "renda", a palavra da casa).
test("C8 as três de decidir: rótulo e textos das telas 1 e 11 do mockup", () => {
  const de = (id: string) => FERRAMENTAS_DONO.find((f) => f.id === id)!;
  assert.equal(de("impostos").rotulo, "Impostos: PF ou PJ?");
  // ASSERÇÃO ALTERADA (decisão do Gerente, 14/12: a descrição do cartão alinha-se pela frase da tela do mockup; tela 4
  // e tela 3, sem os números da conta).
  assert.equal(de("impostos").descricao, "A sua renda de aluguel, por mês, nos dois caminhos. Em estimativa.");
  assert.equal(de("impostos").textoSemCasa, "A estimativa com a renda que espera receber.");
  assert.equal(de("mobilia").descricao, "A mesma conta que aparece no cadastro do imóvel, no passo da mobília. Aqui pode refazê-la quando quiser.");
  assert.equal(de("mobilia").textoSemCasa, "Veja se vale a pena mobiliar antes de anunciar.");
  assert.deepEqual(ferramentasVisiveis({ temImovel: false }).map((f) => f.id), ["simulador", "mobilia", "impostos"]);
});
