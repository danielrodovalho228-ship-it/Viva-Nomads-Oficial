/* Roda: node --test src/lib/e254-estadia-minima.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calcularTotalMensal, estadiaDoImovel, linhaEstadiaMinima, precoDoImovel } from "./precos.ts";
import { totalDoCartaoDoDono } from "./cartao-modelo.ts";
import { barraFixaImovel } from "./barra-fixa-imovel.ts";
import { formatBRL } from "./utils.ts";
import type { Property } from "./types.ts";

const ler = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const imovel = (o: Partial<Property> = {}) =>
  ({ monthlyPrice: 3000, condoFee: 450, utilitiesMode: "included", utilitiesEstimate: 0, prepFee: 0, checkoutCleaningEnabled: true, checkoutCleaningFee: 450, minPeriodDays: 90, ...o }) as unknown as Property;

test("E254-A: mínimo de 3 meses + limpeza de saída R$ 450 — o total soma a limpeza, discriminada na conta", () => {
  const p = imovel();
  const mes = precoDoImovel(p).totalPorMes;
  assert.equal(mes, 3450);
  const e = estadiaDoImovel(p, 3)!;
  assert.equal(e.total, 3 * 3450 + 450);
  assert.equal(e.conta, `3 × ${formatBRL(3450)} + limpeza de saída ${formatBRL(450)}`);
  assert.equal(linhaEstadiaMinima(p, 3), `Estadia mínima (3 meses): ${formatBRL(10800)} · ${e.conta}`);
  // A limpeza de saída nunca entra no Total/mês.
  assert.equal(calcularTotalMensal(p).total, mes);
  // Asserção alterada (4420 delta 3, Dúvida 11): precosDaPrevia foi apagada; a prévia do Passo 10 é a caixa da página
  // (CaixaDoTotal — i3-delta2 P1). Saíram as 4 asserções da prévia.
  // Barra do celular da página pública: o mesmo total.
  const barra = barraFixaImovel({ monthlyPrice: 3000, totalMensal: mes, meses: 3, totalPeriodo: e.total, exemplo: false, candidatouSe: false, hoje: "2026-10-30" });
  assert.equal(barra.estadia, `${formatBRL(10800)} em 3 meses`);
});

// E756 (reprovado ao vivo em 11/11/2026, devolvido à Pista B; vigia 12/11: regra única de composição em todas as superfícies): com mínimo de 1 mês a linha do dono não tinha total ("o total é o do mês"), e a prévia do Passo 10 somava as limpezas
// (R$ 4.660 no ube-001 contra R$ 3.960). Agora a linha de 1 mês tem o total e a conta da regra única, como a prévia.
test("E254-A/E756: mínimo de 1 mês — a linha tem o total e a conta da regra única (igual à prévia do dono)", () => {
  const p = imovel({ minPeriodDays: 30 });
  const e = estadiaDoImovel(p, 1)!;
  assert.equal(linhaEstadiaMinima(p, 1), `Estadia mínima (1 mês): ${formatBRL(e.total)} · ${e.conta}`);
});

// Asserção alterada (4420 delta 3, Dúvida 11): estadiaDoCartaoDoDono foi apagada; o cartão de Meus anúncios usa
// totalDoCartaoDoDono (o total da página, i3-delta2 P2). A regra "diz sempre a estadia mínima; sem o campo, não inventa"
// passa a ser provada nela.
test("QA 31/10: o cartão de Meus anúncios SEMPRE diz a estadia mínima configurada; sem o campo, não inventa", () => {
  assert.match(totalDoCartaoDoDono(imovel({ minPeriodDays: 30 })).estadia ?? "", /^Total por 1 mês \(estadia mínima\): /);
  assert.match(totalDoCartaoDoDono(imovel({ minPeriodDays: 90 })).estadia ?? "", /^Total por 3 meses \(estadia mínima\): /);
  assert.equal(totalDoCartaoDoDono(imovel({ minPeriodDays: undefined })).estadia, null);
  assert.equal(totalDoCartaoDoDono(imovel({ minPeriodDays: 0 })).estadia, null);
});

test("E254-A: sem limpeza de saída — a conta não menciona limpeza", () => {
  const e = estadiaDoImovel(imovel({ checkoutCleaningEnabled: false, checkoutCleaningFee: 0 }), 3)!;
  assert.equal(e.total, 3 * 3450);
  assert.equal(e.conta, `3 × ${formatBRL(3450)}`);
  assert.doesNotMatch(e.conta, /limpeza/i);
});

test("E254-A: prévia, cartão de Meus anúncios e página pública usam a mesma função", () => {
  // Asserção alterada (4420 delta 3, Dúvida 11): sai a leitura de passo10-colunas.ts (precosDaPrevia, apagada); a prévia
  // é a caixa da página (as asserções abaixo).
  assert.doesNotMatch(ler("lib/anuncio/passo10-colunas.ts"), /precosDaPrevia|estadiaDoImovel\(/);
  // Asserção alterada (4420 delta 2, ORDEM-DUET-2006): a prévia do Passo 10 e a página pública usam o MESMO componente
  // (CaixaDoTotal → totalDaPagina); Meus anúncios mostra o mesmo total (totalDoCartaoDoDono), limpezas numa linha à parte.
  assert.match(ler("app/(dashboard)/dashboard/imoveis/imoveis-client.tsx"), /estadia: totalDoCartaoDoDono\(p\)\.estadia/);
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): a Revisão já não tem preços dentro da
  // página; a prévia do Passo 10 é o "Ver no tamanho real", que desenha o PriceCard da página (→ CaixaDoTotal, abaixo).
  assert.doesNotMatch(ler("app/(dashboard)/dashboard/imoveis/novo/etapa-revisar.tsx"), /CaixaDoTotal|previa-precos/);
  assert.match(ler("app/(dashboard)/dashboard/imoveis/novo/previa-tamanho-real.tsx"), /<PriceCard\b/);
  assert.match(ler("components/property/price-card.tsx"), /<CaixaDoTotal property=\{property\}/);
  // Asserção alterada (A20, 16/12): a caixa lê valorETotalDoAnuncio (que usa totalDaPagina por dentro) para o "Valor por …" e o "Total da estadia, com as limpezas".
  assert.match(ler("components/property/caixa-do-total.tsx"), /valorETotalDoAnuncio\(property, meses, dias\)/);
  // E562 (telas): com as datas escolhidas, o total vem em dias (estadiaDoImovelEmDias); sem datas, a mesma função em meses.
  // E756 (reprovado ao vivo em 11/11/2026, devolvido à Pista B; vigia 12/11: regra única de composição em todas as superfícies): sem datas, o total da regra única também com 1 mês (antes: só com N > 1).
  // Asserção alterada (I3 regra final, ORDEM-DUET-2004): sem datas, a barra do celular diz o mesmo "Total por N meses" da página e do cartão (totalDaPagina); com datas, o total em dias.
  // Asserção alterada (4420 delta 2, ORDEM-DUET-2006): com datas também a mesma função — a barra recebe o texto de
  // totalDaPagina com os dias ("Total por N dias"), sem as limpezas únicas.
  // Asserção alterada (A20, 16/12): a barra recebe o "Valor por …" da função do anúncio (o mesmo número, sem a palavra "Total").
  assert.match(ler("app/(public)/imoveis/[id]/property-detail.tsx"), /textoDoTotal: valorETotalDoAnuncio\(property, meses, estadiaSelecao\?\.dias \?\? null\)\.valor\.texto/);
});

test("E254-A: a prévia do Passo 10 recebe os pagamentos únicos (preparação e limpeza de saída) que o cartão e a página somam", () => {
  const pg = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  const bloco = pg.slice(pg.indexOf("const previewProperty = {"), pg.indexOf("} as Property;", pg.indexOf("const previewProperty = {")));
  for (const campo of ["prepFee,", "minPeriodDays: Number(minPeriod) || 30", "checkoutCleaningEnabled: limpezaSaida.ativa", "checkoutCleaningFee: limpezaSaida.valor"]) assert.ok(bloco.includes(campo), campo);
});
