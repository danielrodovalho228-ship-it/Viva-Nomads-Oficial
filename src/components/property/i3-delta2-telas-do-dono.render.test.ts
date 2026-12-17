/*
  4420 delta 2 (ORDEM-DUET-2006, decisão do coordenador): as telas do dono alinhadas com a página pública.
   • P1: a prévia do Passo 10 desenha o total pelo MESMO componente da caixa de preço da página (CaixaDoTotal), com os
     mesmos argumentos — o mesmo total e as mesmas linhas para o mesmo anúncio (renderização real, sem cópia).
   • P2: em "Meus anúncios", o mesmo total do cartão e da página, com as limpezas numa linha à parte.
   • P3: nenhuma tela do proprietário soma as limpezas únicas ao total (nenhuma função que as soma é usada lá).
   • P4 (condição da dúvida 7): com datas escolhidas, o cartão, a página (caixa e barra) e a prévia usam a mesma função
     (totalDoCartao com dias) e o rótulo diz os dias; as limpezas continuam fora do total, na linha à parte.
   • P5 (dúvida 8): os textos de uma limpeza só deixam de ser PROPOSTA DE TEXTO.
  Roda: node --test src/components/property/i3-delta2-telas-do-dono.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { estadiaDoImovel, estadiaDoImovelEmDias } from "../../lib/precos.ts";
import { barraFixaImovel } from "../../lib/barra-fixa-imovel.ts";
import * as modelo from "../../lib/cartao-modelo.ts";
import { mesesDoCartao } from "../../lib/cartao-preco.ts";
import { mesesDoTotalDaPagina, SELECAO_VAZIA } from "../../lib/imovel/selecao-estadia.ts";
import { formatBRL } from "../../lib/utils.ts";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";
import type { Property } from "../../lib/types.ts";

register("./i3-render-harness/loader.mjs", import.meta.url);
const { CaixaDoTotal } = (await import("./caixa-do-total.tsx").catch(() => ({ CaixaDoTotal: () => null }))) as { CaixaDoTotal: (p: { property: Property; meses: number; dias?: number | null }) => null };
const { limpezasUnicasDoAnuncio, totalDaPagina, totalDoCartao } = modelo;
const totalDoCartaoDoDono = (modelo as unknown as { totalDoCartaoDoDono: (p: Property) => { estadia: string | null; limpezas: string | null } }).totalDoCartaoDoDono;

const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));
const html = (el: ReturnType<typeof h>) => renderToStaticMarkup(el).replace(/ /g, " ");
const sem = (s: string) => s.replace(/ /g, " ");

const COMPLETO = {
  id: "i3d2-completo",
  monthlyPrice: 3200,
  condoFee: 480,
  utilitiesMode: "fixed",
  utilitiesEstimate: 280,
  limpezaEstadia: { porMes: 2, valorMes: 300 },
  prepFee: 450,
  checkoutCleaningEnabled: true,
  checkoutCleaningFee: 250,
  minPeriodDays: 90,
} as unknown as Property;
const SEM_MINIMO = { ...COMPLETO, id: "i3d2-sem-min", minPeriodDays: null } as unknown as Property;
const MINIMO = mesesDoCartao(undefined, COMPLETO.minPeriodDays ?? undefined);
const LIMPEZAS = limpezasUnicasDoAnuncio(COMPLETO)!;

const PRECO_CARD = "src/components/property/price-card.tsx";
const REVISAR = "src/app/(dashboard)/dashboard/imoveis/novo/etapa-revisar.tsx";
const MEUS = "src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx";
const PREVIA = "src/app/(dashboard)/dashboard/imoveis/novo/previa-anuncio.tsx";
const DETALHE = "src/app/(public)/imoveis/[id]/property-detail.tsx";

test("P1 prévia do Passo 10 = página: o mesmo componente, o mesmo total e as mesmas linhas", () => {
  // A página e a prévia desenham o total pelo MESMO componente (nada de cópia).
  assert.match(ler(PRECO_CARD), /<CaixaDoTotal\b/);
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): a Revisão já não tem preços dentro da
  // página; a prévia do Passo 10 é o "Ver no tamanho real" (previa-tamanho-real), que desenha o PriceCard da página —
  // o mesmo CaixaDoTotal, sem cópia.
  assert.doesNotMatch(ler(REVISAR), /CaixaDoTotal|previa-precos/);
  assert.match(ler("src/app/(dashboard)/dashboard/imoveis/novo/previa-tamanho-real.tsx"), /<PriceCard\b/);
  // A página sem datas abre na estadia mínima: o mesmo número de meses da prévia (executado, não lido).
  for (const min of [30, 60, 90, 180, null]) assert.equal(mesesDoTotalDaPagina(SELECAO_VAZIA, min), mesesDoCartao(undefined, min ?? undefined), `mínimo ${min}`);
  assert.match(ler(DETALHE), /const meses = mesesDoTotalDaPagina\(selecao, property\.minPeriodDays\);/);
  // Renderização real: o total da página (sem as limpezas), a conta e a linha das limpezas à parte.
  const caixa = html(h(CaixaDoTotal, { property: COMPLETO, meses: MINIMO }));
  const t = totalDaPagina(COMPLETO, MINIMO);
  // Asserção alterada (A20, 16/12): o valor da página (sem as limpezas) chama-se "Valor por N meses" e, logo por baixo,
  // vem o "Total da estadia, com as limpezas" (o valor da regra única); as limpezas seguem na linha delas.
  const vt = modelo.valorETotalDoAnuncio(COMPLETO, MINIMO);
  assert.equal(vt.valor.numero, t.valor);
  assert.ok(caixa.includes(sem(vt.valor.texto)), `falta o valor: ${vt.valor.texto}`);
  assert.ok(caixa.includes(sem(LIMPEZAS.linha)), "falta a linha das limpezas");
  assert.match(caixa, /data-testid="linha-limpezas-unicas"/);
  const somado = estadiaDoImovel(COMPLETO, MINIMO)!.total;
  assert.notEqual(somado, t.valor);
  assert.equal(vt.total.numero, somado);
  assert.ok(caixa.includes(sem(vt.total.texto)), "a caixa mostra o total da estadia com as limpezas somadas");
  assert.ok(!caixa.includes(sem(t.texto)), "o texto \"Total por …\" sem as limpezas sai da caixa");
});

test("P2 Meus anúncios: o mesmo total, com as limpezas numa linha à parte", () => {
  assert.deepEqual(totalDoCartaoDoDono(COMPLETO), { estadia: totalDoCartao(COMPLETO).texto, limpezas: LIMPEZAS.linha });
  assert.equal(totalDoCartao(COMPLETO).valor, totalDaPagina(COMPLETO, MINIMO).valor);
  // Sem estadia mínima gravada, o cartão não inventa número; as limpezas continuam à parte.
  assert.deepEqual(totalDoCartaoDoDono(SEM_MINIMO), { estadia: null, limpezas: LIMPEZAS.linha });
  assert.deepEqual(totalDoCartaoDoDono({ ...COMPLETO, prepFee: 0, checkoutCleaningEnabled: false } as unknown as Property).limpezas, null);
  const meus = ler(MEUS);
  assert.match(meus, /totalDoCartaoDoDono\(p\)/);
  assert.match(meus, /data-testid="anuncio-limpezas-unicas"/);
});

test("P3 nenhuma tela do proprietário soma as limpezas ao total", () => {
  for (const f of [REVISAR, MEUS, PREVIA]) {
    const src = ler(f);
    assert.doesNotMatch(src, /\b(estadiaDoImovel|estadiaDoImovelEmDias|estadiaDoCartaoDoDono|linhaEstadiaMinima|precosDaPrevia|estadiaNoCartao)\b/, f);
  }
});

test("P4 com datas: a mesma função no cartão, na página e na prévia, o rótulo diz os dias e as limpezas ficam fora", () => {
  for (const dias of [1, 43, 95]) {
    const cartao = totalDoCartao(COMPLETO, undefined, dias);
    const est = estadiaDoImovelEmDias(COMPLETO, dias)!;
    assert.equal(cartao.valor, Math.round((est.total - LIMPEZAS.valor) * 100) / 100, `valor ${dias}`);
    assert.equal(cartao.dias, dias);
    assert.match(cartao.texto, new RegExp(`^Total por ${dias} ${dias === 1 ? "dia" : "dias"}: `));
    // A página (com qualquer duração de busca) usa a MESMA função quando há datas.
    for (const meses of [1, MINIMO, 6]) assert.deepEqual(totalDaPagina(COMPLETO, meses, dias), cartao, `página ${dias}/${meses}`);
    // A caixa (página e prévia) desenha esse total e a linha das limpezas; nada de "Total da estadia" com elas somadas.
    // Asserção alterada (A20, 16/12): a caixa diz "Valor por N dias" (o mesmo número do cartão) e, logo por baixo, o
    // "Total da estadia, com as limpezas" (o total da regra única em dias).
    const caixa = html(h(CaixaDoTotal, { property: COMPLETO, meses: MINIMO, dias }));
    const vt = modelo.valorETotalDoAnuncio(COMPLETO, MINIMO, dias);
    assert.equal(vt.valor.numero, cartao.valor);
    assert.ok(caixa.includes(sem(vt.valor.texto)), `caixa ${dias}: ${vt.valor.texto}`);
    assert.ok(caixa.includes(sem(LIMPEZAS.linha)), `caixa ${dias}: limpezas`);
    assert.ok(caixa.includes(sem(vt.total.texto)), `caixa ${dias}: ${vt.total.texto}`);
    assert.equal(vt.total.numero, est.total);
    // Asserção acrescentada depois do commit vermelho (mutantes M13/M11 do delta 2): a conta com datas também fica sem as
    // limpezas, e a caixa desenha essa conta; a barra do celular diz o texto da página mesmo quando lhe chegam os dias.
    // (As limpezas DURANTE a estadia, recorrentes, seguem na conta; as únicas — preparação e saída — não.)
    assert.doesNotMatch(cartao.conta, /preparação|saída/i, `conta ${dias}: ${cartao.conta}`);
    assert.match(est.conta, /preparação/, "a conta da proposta tem a preparação (o caso a morder)");
    assert.ok(cartao.conta.length > 0);
    // Asserção alterada (A20, 16/12): a barra recebe o "Valor por N dias" do anúncio.
    const barra = barraFixaImovel({ monthlyPrice: COMPLETO.monthlyPrice, totalMensal: modelo.totalDoCartao(COMPLETO, 1).valor, meses: 1, dias, totalPeriodo: est.total, textoDoTotal: vt.valor.texto, exemplo: false, candidatouSe: false });
    assert.equal(barra.estadia, vt.valor.texto, `barra ${dias}`);
  }
  // A barra do celular recebe o mesmo texto, com ou sem datas.
  const detalhe = ler(DETALHE);
  // Asserção alterada (A20, 16/12): o texto da barra é o "Valor por …" da função do anúncio.
  assert.match(detalhe, /textoDoTotal: valorETotalDoAnuncio\(property, meses, estadiaSelecao\?\.dias \?\? null\)\.valor\.texto/);
  assert.doesNotMatch(detalhe, /totalPeriodo: estadiaSelecao/);
  assert.match(ler(PRECO_CARD), /<CaixaDoTotal property=\{property\} meses=\{meses\} dias=\{dias\}/);
});

test("P5 os textos de uma limpeza só estão aprovados: sem a marca de proposta", () => {
  const bruto = readFileSync("src/lib/cartao-modelo.ts", "utf8");
  const doc = bruto.slice(bruto.lastIndexOf("/**", bruto.indexOf("export function limpezasUnicasDoAnuncio")), bruto.indexOf("export function limpezasUnicasDoAnuncio"));
  assert.doesNotMatch(doc, /PROPOSTA DE TEXTO/);
  assert.match(doc, /aprovad/i);
});
