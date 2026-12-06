/*
  4420 delta 4 (ORDEM-DUET-2025, emendada pela ORDEM-DUET-2038 e arrancada pela ORDEM-DUET-2051): uma asserção por
  fugitivo da mordida da Pista 3 ao delta 3 (cabeça 147cfdc90).
   • Q3: com o aviso de estadia mínima, a caixa NÃO mostra o total (nem a conta, nem as limpezas), só o aviso.
   • Q21: em "Meus anúncios", a linha das limpezas únicas está no bloco do preço, com o texto da função única.
     (A linha da limpeza na t653 e o "Passo 8 de 10" ficam com a Code 1 — ORDEM-DUET-2038 §3 / 2051 §3.)
   • Z5: o "aprox." depende de o custo fixo (contas por estimativa) ser maior que zero, não do modo — o anúncio de
     contas fixas com estimativa zero não leva "aprox.".
   • SEP: o separador "·" da barra do celular e da caixa lateral fica escondido dos leitores de ecrã (aria-hidden).
   • D10 (5): o resumo do "Pedir para morar" com datas — (a) sem limpezas, o rótulo não fala de limpezas; (b) as três
     linhas do total ficam à vista na revisão; (c) a "Conta do total" soma os números certos; (d) o valor do total
     leva o "aprox." e o período por extenso; (e) com a estadia de outros dias (datas trocadas), o resumo não usa as
     linhas do total (guarda de dias iguais).
  O Q12 fica como equivalente nomeado (os meses não têm leitor no ramo com datas) — no corpo do PR.
  Roda: node --test src/components/property/i3-delta4.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as precos from "../../lib/precos.ts";
import * as modelo from "../../lib/cartao-modelo.ts";
import { barraFixaImovel } from "../../lib/barra-fixa-imovel.ts";
import { resumoSolicitacao, parcelasDoResumo } from "../../lib/reserva-imovel.ts";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";
import type { Property } from "../../lib/types.ts";

register("./i3-render-harness/loader.mjs", import.meta.url);
type Comp = (p: Record<string, unknown>) => null;
const { CaixaDoTotal } = (await import("./caixa-do-total.tsx")) as unknown as { CaixaDoTotal: Comp };
const { BarraFixaCelular } = (await import("./barra-fixa-celular.tsx")) as unknown as { BarraFixaCelular: Comp };

const NBSP = / /g;
const html = (el: ReturnType<typeof h>) => renderToStaticMarkup(el).replace(NBSP, " ");
const sem = (s: string) => s.replace(NBSP, " ");

const COMPLETO = {
  id: "i3d4-completo",
  monthlyPrice: 3200,
  condoFee: 480,
  utilitiesMode: "fixed",
  utilitiesEstimate: 280,
  limpezaEstadia: { porMes: 2, valorMes: 300 },
  prepFee: 450,
  checkoutCleaningEnabled: true,
  checkoutCleaningFee: 250,
  minPeriodDays: 90,
  availableFrom: "2026-01-01",
} as unknown as Property;
const SEM_LIMPEZAS = { ...COMPLETO, id: "i3d4-sem", prepFee: 0, checkoutCleaningEnabled: false, checkoutCleaningFee: 0 } as unknown as Property;
const ENTRADA = "2027-01-10";
const SAIDA_43 = "2027-02-22";

function resumo(p: Property, saida: string, dias: number, diasDaEstadia = dias) {
  const mes = precos.calcularTotalMensal(p);
  return resumoSolicitacao({
    monthlyPrice: p.monthlyPrice,
    inicioDesejado: ENTRADA,
    fimDesejado: saida,
    hoje: "2026-12-06",
    totalMensal: mes.total,
    ...parcelasDoResumo(mes),
    estadiaDias: precos.estadiaDoImovelEmDias(p, diasDaEstadia),
    totalDaProposta: modelo.linhasDoTotalDaProposta(p, dias),
  } as never);
}

test("Q3 com o aviso de estadia mínima, a caixa não mostra total, conta nem limpezas — só o aviso", () => {
  const doc = html(h(CaixaDoTotal as never, { property: COMPLETO, meses: 1, estadiaMinimaAviso: 90 } as never));
  assert.match(doc, /data-testid="cartao-lateral-estadia-minima"[^>]*>Estadia mínima de 90 dias\./);
  for (const id of ["cartao-lateral-estadia", "cartao-lateral-estadia-conta", "linha-limpezas-unicas"]) {
    assert.ok(!doc.includes(`data-testid="${id}"`), `sem ${id} com o aviso`);
  }
  assert.doesNotMatch(doc, /Total por/);
});

test("Q21 Meus anúncios: a linha das limpezas únicas, com o texto da função única, dentro do bloco do preço", () => {
  const meus = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx", "utf8")).replace(/\s+/g, " ");
  const i = meus.indexOf("<PrecoComContexto rotulo={rotuloDoCartaoDoDono(p)}");
  assert.ok(i > 0, "o bloco do preço do cartão do dono");
  const bloco = meus.slice(i, meus.indexOf("</>", i));
  assert.match(
    bloco,
    /\{totalDoCartaoDoDono\(p\)\.limpezas && \( <p className="[^"]*" data-testid="anuncio-limpezas-unicas"> \{totalDoCartaoDoDono\(p\)\.limpezas\} <\/p> \)\}/,
  );
});

test("Z5 o 'aprox.' vem do custo fixo maior que zero, não do modo: contas fixas com estimativa zero não levam 'aprox.'", () => {
  const ZERO = { ...COMPLETO, id: "i3d4-fixo-zero", utilitiesMode: "fixed", utilitiesEstimate: 0 } as unknown as Property;
  for (const dias of [null, 43]) {
    assert.equal(modelo.totalDaPagina(ZERO, 3, dias).aprox, false, `dias=${dias}`);
    assert.doesNotMatch(modelo.totalDaPagina(ZERO, 3, dias).texto, /aprox\./, `dias=${dias}`);
    assert.match(modelo.totalDaPagina(COMPLETO, 3, dias).texto, / aprox\.$/, `dias=${dias} (com estimativa)`);
  }
});

test("SEP o separador '·' da barra do celular e da caixa lateral fica escondido dos leitores de ecrã", () => {
  const total = modelo.totalDaPagina(COMPLETO, 3, null);
  const barra = barraFixaImovel({ monthlyPrice: COMPLETO.monthlyPrice, totalMensal: precos.calcularTotalMensal(COMPLETO).total, meses: 3, textoDoTotal: total.texto, exemplo: false, candidatouSe: false, hoje: "2026-12-06" });
  const docBarra = html(h(BarraFixaCelular as never, { barra, pending: false, haReal: true, onSolicitar() {}, onAgendarVisita() {} } as never));
  const docCaixa = html(h(CaixaDoTotal as never, { property: COMPLETO, meses: 3 } as never));
  for (const [nome, doc] of [["barra", docBarra], ["caixa", docCaixa]] as const) {
    const seps = doc.match(/<span[^>]*>· <\/span>/g) ?? [];
    assert.equal(seps.length, 1, `${nome}: um separador`);
    assert.match(seps[0], /aria-hidden="true"/, `${nome}: o separador tem aria-hidden`);
  }
});

test("D10a sem limpezas, o rótulo do total da estadia não fala de limpezas", () => {
  const t = modelo.linhasDoTotalDaProposta(SEM_LIMPEZAS, 43);
  assert.equal(t.limpezas, null);
  assert.equal(t.total.rotulo, "Total da estadia (43 dias)");
});

test("D10b as três linhas do total ficam à vista no passo de revisão (revisar)", () => {
  const t = modelo.linhasDoTotalDaProposta(COMPLETO, 43);
  const r = resumo(COMPLETO, SAIDA_43, 43);
  for (const l of [t.pagina, t.limpezas!, t.total]) {
    const linha = r.linhas.find((x) => x.rotulo === l.rotulo);
    assert.ok(linha, l.rotulo);
    assert.equal(linha!.revisar, true, `${l.rotulo}: revisar`);
  }
});

test("D10c a 'Conta do total' soma o total da página com as limpezas e dá o total da estadia", () => {
  const t = modelo.linhasDoTotalDaProposta(COMPLETO, 43);
  const r = resumo(COMPLETO, SAIDA_43, 43);
  const conta = r.linhas.find((x) => x.rotulo === "Conta do total");
  const f = precos.formatBRLExato;
  assert.equal(sem(conta!.valor), sem(`${f(t.pagina.numero)} + ${f(t.limpezas!.numero)} = ${f(t.pagina.numero + t.limpezas!.numero)}`));
  assert.equal(t.total.numero, Math.round((t.pagina.numero + t.limpezas!.numero) * 100) / 100);
});

test("D10d o valor do total da estadia leva o 'aprox.' e o período por extenso", () => {
  const t = modelo.linhasDoTotalDaProposta(COMPLETO, 43);
  assert.equal(sem(t.total.valor), sem(`${precos.formatBRLExato(t.total.numero)} aprox. (${precos.periodoPorExtenso(43)})`));
  assert.match(sem(t.total.valor), / aprox\. \(1 mês \+ 13 dias\)$/);
});

test("D10e com a estadia de outros dias (datas trocadas), o resumo não usa as linhas do total", () => {
  const t = modelo.linhasDoTotalDaProposta(COMPLETO, 43);
  const r = resumo(COMPLETO, SAIDA_43, 43, 90);
  const rot = r.linhas.map((l) => l.rotulo);
  for (const l of [t.pagina, t.limpezas!, t.total]) assert.ok(!rot.includes(l.rotulo), `sem "${l.rotulo}" com a estadia antiga`);
  assert.ok(!rot.includes("Conta do total"), "sem a conta da estadia antiga");
});

// ── 4420 delta 5 (ORDEM-DUET-2059): as curas da mordida da Pista 3 ao delta 4 (cabeça 91dc6be63) e a lacuna SEP-L ──

test("Q21c a linha das limpezas únicas tem a classe exacta: nem escondida por classe, nem só para leitores de ecrã", () => {
  const meus = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx", "utf8")).replace(/\s+/g, " ");
  assert.match(meus, /<p className="text-xs text-ink tabular-nums" data-testid="anuncio-limpezas-unicas">/);
});

test("SEPc na caixa de preço, nenhum separador '·' fora do esconderijo dos leitores de ecrã", () => {
  const doc = html(h(CaixaDoTotal as never, { property: COMPLETO, meses: 3 } as never));
  const semEscondidos = doc.replace(/<span aria-hidden="true">· <\/span>/g, "");
  assert.ok(!semEscondidos.includes("·"), "um '·' que o leitor de ecrã lê");
});

test("D10d1 com estimativa zero, o total da estadia da proposta vai sem 'aprox.'", () => {
  const ZERO = { ...COMPLETO, id: "i3d5-fixo-zero", utilitiesMode: "fixed", utilitiesEstimate: 0 } as unknown as Property;
  const t = modelo.linhasDoTotalDaProposta(ZERO, 43);
  assert.doesNotMatch(t.total.valor, /aprox\./);
  assert.match(sem(t.total.valor), /\(1 mês \+ 13 dias\)$/);
});

test("D10e2 a guarda é de dias iguais: a estadia de 30 dias com o pedido de 43 também não usa as linhas do total", () => {
  const t = modelo.linhasDoTotalDaProposta(COMPLETO, 43);
  const r = resumo(COMPLETO, SAIDA_43, 43, 30);
  const rot = r.linhas.map((l) => l.rotulo);
  for (const l of [t.pagina, t.limpezas!, t.total]) assert.ok(!rot.includes(l.rotulo), `sem "${l.rotulo}" com a estadia de 30 dias`);
  assert.ok(!rot.includes("Conta do total"), "sem a conta da estadia de 30 dias");
});

test("SEP-L na barra do celular, o rótulo de acessibilidade do link do total usa vírgula, não o '·' (o texto à vista não muda)", () => {
  const total = modelo.totalDaPagina(COMPLETO, 3, null);
  const barra = barraFixaImovel({ monthlyPrice: COMPLETO.monthlyPrice, totalMensal: precos.calcularTotalMensal(COMPLETO).total, meses: 3, textoDoTotal: total.texto, exemplo: false, candidatouSe: false, hoje: "2026-12-06" });
  const doc = html(h(BarraFixaCelular as never, { barra, pending: false, haReal: true, onSolicitar() {}, onAgendarVisita() {} } as never));
  const rotulos = [...doc.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]);
  const doTotal = rotulos.filter((r) => r.includes("ver caução e taxas no detalhe"));
  assert.equal(doTotal.length, 1, rotulos.join(" | "));
  assert.ok(!doTotal[0].includes("·"), doTotal[0]);
  assert.equal(doTotal[0], sem(`${barra.mes}, ${barra.estadia}: ver caução e taxas no detalhe`));
  // À vista continua o "·" (escondido dos leitores de ecrã).
  assert.equal((doc.match(/<span aria-hidden="true">· <\/span>/g) ?? []).length, 1);
});

// ORDEM-DUET-2065 §1a — cura SEP-L3 da Pista 3 para o fugitivo SEPLd: um title (ou outro atributo) com o "·" no link do
// total, que o leitor de ecrã lê como descrição, passava pelo SEP-L (que só olhava o aria-label).
test("SEP-L3 na barra do celular, nenhum atributo do link do total leva o '·' (aria-label, title, aria-description…)", () => {
  const total = modelo.totalDaPagina(COMPLETO, 3, null);
  const barra = barraFixaImovel({ monthlyPrice: COMPLETO.monthlyPrice, totalMensal: precos.calcularTotalMensal(COMPLETO).total, meses: 3, textoDoTotal: total.texto, exemplo: false, candidatouSe: false, hoje: "2026-12-06" });
  assert.ok(barra.estadia, "o caso tem a estadia (é aí que o '·' aparece à vista)");
  const doc = html(h(BarraFixaCelular as never, { barra, pending: false, haReal: true, onSolicitar() {}, onAgendarVisita() {} } as never));
  const aberturas = [...doc.matchAll(/<[a-z][^>]*\bdata-testid="barra-total"[^>]*>/g)].map((m) => m[0]);
  assert.equal(aberturas.length, 1, "um link do total");
  const atributos = [...aberturas[0].matchAll(/\s([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:="([^"]*)")?/g)].map((m) => [m[1], m[2] ?? ""] as const);
  assert.ok(atributos.some(([n]) => n === "aria-label"), aberturas[0]);
  for (const [nome, valor] of atributos) {
    assert.ok(!valor.includes("·") && !valor.includes("&middot;") && !valor.includes("&#183;") && !valor.includes("&#xb7;"), `${nome}="${valor}"`);
  }
});
