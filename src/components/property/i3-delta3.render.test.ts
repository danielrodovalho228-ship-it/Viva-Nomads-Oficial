/*
  4420 delta 3 (ORDEM-DUET-2009/2010/2013/2014/2015) — travas com renderização real (node --test, sem Next):
   • F1 (ORDEM-2010): a frase "Sem taxa de plataforma para você." sai da caixa de preço; a linha "Taxa da Viva para você:
     R$ 0" fica, na lista do "Quanto você paga por mês". Mutante que repõe a frase morre aqui.
   • F2 (fugitivos Z): a caixa de preço desenha a linha da caução (LINHA_CAUCAO) fora do total mensal, e o total não a soma.
   • B1 (defeito t1603): o texto da barra do celular e o da caixa lateral são EXATAMENTE o total da página (sem o "·"
     dentro do texto); o separador fica de fora, só visual.
   • D9: com datas, o total mostra o valor da função única, exato, com centavos quando os há (sem arredondar).
   • D10 (ORDEM-2014): o resumo do "Pedir para morar" com datas — (1) o rótulo do total nunca é "Total por N meses/dias",
     diz que é o total da estadia com as limpezas; (2) linhas por ordem: o total da página → as limpezas como cobrança
     única → (o total da estadia) → a caução em linha própria, fora do total; (3) o total = a soma das duas linhas = o
     valor que a proposta grava (calcularTotais dos termos do anúncio).
   • D11: precosDaPrevia e estadiaDoCartaoDoDono deixam de existir.
  Roda: node --test src/components/property/i3-delta3.render.test.ts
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
import { LINHA_CAUCAO, resumoSolicitacao, parcelasDoResumo } from "../../lib/reserva-imovel.ts";
import { calcularTotais, type TermosProposta } from "../../lib/propostas/regras.ts";
import { formatBRL } from "../../lib/utils.ts";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";
import type { Property } from "../../lib/types.ts";

register("./i3-render-harness/loader.mjs", import.meta.url);
type Comp = (p: Record<string, unknown>) => null;
const { PriceCard } = (await import("./price-card.tsx")) as unknown as { PriceCard: Comp };
const { CaixaDoTotal } = (await import("./caixa-do-total.tsx")) as unknown as { CaixaDoTotal: Comp };
const { BarraFixaCelular } = (await import("./barra-fixa-celular.tsx")) as unknown as { BarraFixaCelular: Comp };

const NBSP = /\u00a0/g;
const html = (el: ReturnType<typeof h>) => renderToStaticMarkup(el).replace(NBSP, " ");
const texto = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, '"');
/** O texto (sem tags) do elemento com o data-testid (o primeiro), até ao fecho do mesmo nível. */
function porTestid(doc: string, id: string): string | null {
  const i = doc.indexOf(`data-testid="${id}"`);
  if (i < 0) return null;
  const abre = doc.lastIndexOf("<", i);
  const tag = /^<(\w+)/.exec(doc.slice(abre))![1];
  let nivel = 0;
  const re = new RegExp(`<${tag}\\b|</${tag}>`, "g");
  re.lastIndex = abre;
  for (let m = re.exec(doc); m; m = re.exec(doc)) {
    nivel += m[0].startsWith("</") ? -1 : 1;
    if (nivel === 0) return texto(doc.slice(doc.indexOf(">", abre) + 1, m.index));
  }
  return null;
}
const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));

const COMPLETO = {
  id: "i3d3-completo",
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
const SEM_LIMPEZAS = { ...COMPLETO, id: "i3d3-sem", prepFee: 0, checkoutCleaningEnabled: false, checkoutCleaningFee: 0 } as unknown as Property;

const caixa = (p: Property, dias: number | null = null) =>
  html(h(PriceCard as never, { property: p, actions: null, meses: 3, dias } as never));

test("F1 a caixa de preço tem a linha 'Taxa da Viva para você: R$ 0' e NÃO tem a frase 'Sem taxa de plataforma para você.'", () => {
  for (const p of [COMPLETO, SEM_LIMPEZAS]) {
    const doc = caixa(p);
    const lista = porTestid(doc, "total-mensal");
    assert.ok(lista, "a lista do mês existe");
    assert.match(lista!, /Taxa da Viva para vocêR\$ 0/, "a linha da taxa fica, com R$ 0");
    assert.doesNotMatch(doc, /Sem taxa de plataforma/i, "a frase sai da caixa");
    assert.equal(porTestid(doc, "sem-taxa-plataforma"), null, "sem o parágrafo da frase");
  }
  // Nenhuma fonte do app volta a ter a frase (nem a constante).
  assert.equal((precos as Record<string, unknown>).TEXTO_SEM_TAXA_PLATAFORMA, undefined);
  for (const arq of ["src/components/property/price-card.tsx", "src/components/property/caixa-do-total.tsx", "src/components/property-card.tsx"]) {
    assert.doesNotMatch(ler(arq), /Sem taxa de plataforma|TEXTO_SEM_TAXA_PLATAFORMA/, arq);
  }
});

test("F2 a caixa de preço desenha a linha da caução por inteiro, fora do total mensal e fora do total da estadia", () => {
  const doc = caixa(COMPLETO);
  assert.equal(porTestid(doc, "linha-caucao"), LINHA_CAUCAO);
  const fora = porTestid(doc, "taxas-itemizadas")!;
  assert.ok(fora.includes(LINHA_CAUCAO), "a caução fica no bloco 'Fora do total mensal'");
  assert.doesNotMatch(porTestid(doc, "total-mensal")!, /Caução/, "a caução não está na lista do mês");
  const mes = precos.calcularTotalMensal(COMPLETO).total;
  assert.equal(porTestid(doc, "total-por-mes"), `Total por mês${formatBRL(mes)}`.replace(NBSP, " "), "o total do mês não soma a caução");
  assert.doesNotMatch(porTestid(doc, "cartao-lateral-estadia")!, /cau[cç][aã]o/i);
});

test("B1 (t1603) a barra do celular e a caixa lateral escrevem o total da página EXATO, sem separador no texto", () => {
  for (const dias of [null, 43]) {
    // Asserção alterada (A20, 16/12): o texto da página sem as limpezas chama-se "Valor por …" (valorETotalDoAnuncio),
    // na barra e na caixa; o separador continua fora do texto.
    const total = modelo.valorETotalDoAnuncio(COMPLETO, 3, dias).valor;
    const barra = barraFixaImovel({ monthlyPrice: COMPLETO.monthlyPrice, totalMensal: precos.calcularTotalMensal(COMPLETO).total, meses: 3, textoDoTotal: total.texto, exemplo: false, candidatouSe: false, hoje: "2026-12-06" });
    const docBarra = html(h(BarraFixaCelular as never, { barra, pending: false, haReal: true, onSolicitar() {}, onAgendarVisita() {} } as never));
    assert.equal(porTestid(docBarra, "barra-total-estadia"), total.texto.replace(NBSP, " "), `barra (dias=${dias})`);
    const docCaixa = html(h(CaixaDoTotal as never, { property: COMPLETO, meses: 3, dias } as never));
    assert.equal(porTestid(docCaixa, "cartao-lateral-estadia"), total.texto.replace(NBSP, " "), `caixa lateral (dias=${dias})`);
    // O separador continua visível, mas fora do texto do total.
    assert.match(texto(docBarra), / · Valor por/);
    assert.match(texto(docCaixa), / · Valor por/);
  }
});

test("D9 com datas, o total vem da função única, exato, com centavos quando os há", () => {
  let achou = 0;
  const QUEBRADO = { ...COMPLETO, id: "i3d3-centavos", monthlyPrice: 3333 } as unknown as Property;
  for (let dias = 31; dias <= 120; dias++) {
    const est = precos.estadiaDoImovelEmDias(QUEBRADO, dias)!;
    const esperado = Math.round((est.total - est.unicos) * 100) / 100;
    const t = modelo.totalDaPagina(QUEBRADO, 3, dias);
    assert.equal(t.valor, esperado, `${dias} dias`);
    assert.equal(t.texto, `Total por ${dias} dias: ${precos.formatBRLExato(esperado)} aprox.`, `${dias} dias`);
    if (Math.round(esperado) !== esperado) {
      achou++;
      const cent = Math.round((esperado % 1) * 100).toString().padStart(2, "0");
      assert.match(t.texto.replace(NBSP, " "), new RegExp(`,${cent} aprox\\.$`), `${dias} dias mostra os centavos`);
    }
  }
  assert.ok(achou > 0, "há casos com centavos");
});

test("D10 o resumo do Pedir para morar: total da página → limpezas (uma vez) → total da estadia = soma = valor gravado; caução fora", () => {
  const linhasDoTotalDaProposta = (modelo as unknown as Record<string, unknown>).linhasDoTotalDaProposta as
    | ((p: Property, dias: number) => { pagina: { rotulo: string; valor: string; numero: number }; limpezas: { rotulo: string; valor: string; numero: number } | null; total: { rotulo: string; valor: string; numero: number } })
    | undefined;
  assert.equal(typeof linhasDoTotalDaProposta, "function", "a função única das linhas do total da proposta existe em cartao-modelo");
  const entrada = "2027-01-10";
  // Caso com centavos (acrescentado depois do commit vermelho): o mensal R$ 3.333 dá total por dias quebrado.
  const CENTAVOS = { ...COMPLETO, id: "i3d3-d10-centavos", monthlyPrice: 3333 } as unknown as Property;
  for (const [p, saida, dias] of [[COMPLETO, "2027-02-22", 43], [COMPLETO, "2027-04-10", 90], [SEM_LIMPEZAS, "2027-02-22", 43], [CENTAVOS, "2027-02-22", 43]] as const) {
    const t = linhasDoTotalDaProposta!(p, dias);
    const pag = modelo.totalDaPagina(p, 3, dias);
    // (2a) a 1.ª linha é o MESMO total da página (e do cartão com datas).
    // Asserção alterada (A20, 16/12): o mesmo número da página, mas com o rótulo "Valor por N dias" (valorETotalDoAnuncio):
    // "Total" só no total da estadia com as limpezas.
    assert.equal(`${t.pagina.rotulo}: ${t.pagina.valor}`, modelo.valorETotalDoAnuncio(p, 3, dias).valor.texto);
    assert.equal(t.pagina.valor, pag.texto.slice(pag.texto.indexOf(": ") + 2));
    assert.equal(t.pagina.numero, pag.valor);
    // (2b) as limpezas: a MESMA linha da página, como cobrança única.
    const limp = modelo.limpezasUnicasDoAnuncio(p);
    assert.equal(t.limpezas ? `${t.limpezas.rotulo}: ${t.limpezas.valor}` : null, limp?.linha ?? null);
    // (1) o rótulo do total nunca é "Total por N meses/dias"; diz que é o total da estadia com as limpezas.
    assert.doesNotMatch(t.total.rotulo, /^Total por \d+/);
    if (limp) assert.match(t.total.rotulo, /^Total da estadia, com as limpezas \(\d+ dias\)$/);
    // (3) total = soma das duas linhas = valor que a proposta grava (calcularTotais dos termos do anúncio).
    const soma = Math.round((t.pagina.numero + (t.limpezas?.numero ?? 0)) * 100) / 100;
    assert.equal(t.total.numero, soma);
    const tt = precos.termosDaEstadiaDoImovel(p);
    const termos: TermosProposta = { valorBase: p.monthlyPrice, descontoPct: 0, descontoValor: 0, motivoDesconto: null, descontoEstadiaPct: 0, meses: Math.max(1, Math.round(dias / 30)), dias, dataEntrada: entrada, condominio: tt.condominio, consumo: tt.consumo, limpezasMes: tt.limpezasMes, valorLimpeza: tt.valorLimpeza, taxaPet: 0, limpezaUnica: tt.limpezaUnica } as TermosProposta;
    assert.equal(t.total.numero, calcularTotais(termos).totalContrato, "igual ao valor gravado na proposta");

    // O resumo usa estas linhas, por esta ordem, e a caução vem depois, em linha própria, fora do total.
    const r = resumoSolicitacao({ monthlyPrice: p.monthlyPrice, inicioDesejado: entrada, fimDesejado: saida, hoje: "2026-12-06", totalMensal: precos.calcularTotalMensal(p).total, ...parcelasDoResumo(precos.calcularTotalMensal(p)), estadiaDias: precos.estadiaDoImovelEmDias(p, dias), totalDaProposta: t } as never);
    const rot = r.linhas.map((l) => l.rotulo);
    const iPag = rot.indexOf(t.pagina.rotulo);
    const iLimp = t.limpezas ? rot.indexOf(t.limpezas.rotulo) : iPag;
    const iTot = rot.indexOf(t.total.rotulo);
    const iCau = rot.indexOf("Caução");
    assert.ok(iPag >= 0 && iLimp >= iPag && iTot > iLimp && iCau > iTot, `ordem: ${rot.join(" | ")}`);
    assert.equal(r.linhas[iPag].valor, t.pagina.valor);
    if (t.limpezas) assert.equal(r.linhas[iLimp].valor, t.limpezas.valor);
    assert.equal(r.linhas[iTot].valor, t.total.valor);
    assert.ok(!rot.some((x) => /^Total por \d+ (mês|meses)/.test(x)), "nenhum rótulo 'Total por N meses' no resumo com datas");
    assert.doesNotMatch(r.linhas[iTot].valor, /cau[cç][aã]o/i);
  }
  // A página passa ao resumo as linhas da função única (a mesma de totalDaPagina e limpezasUnicasDoAnuncio).
  // Asserção alterada (fatia 2 da página nova do anúncio, 17/12): o pedido saiu da property-detail.tsx para a peça partilhada
  // components/property/pedido-no-anuncio.tsx, tal e qual; a trava lê as duas.
  const det = (ler("src/app/(public)/imoveis/[id]/property-detail.tsx") + "\n" + ler("src/components/property/pedido-no-anuncio.tsx"));
  assert.match(det, /totalDaProposta:\s*diasSelecao\s*\?\s*linhasDoTotalDaProposta\(property,\s*diasSelecao\)/);
  const fonte = ler("src/lib/cartao-modelo.ts");
  const corpo = fonte.slice(fonte.indexOf("export function linhasDoTotalDaProposta"));
  assert.match(corpo.slice(0, 1500), /totalDaPagina\(/);
  assert.match(corpo.slice(0, 1500), /limpezasUnicasDoAnuncio\(/);
});

test("D11 as duas funções mortas saem: precosDaPrevia e estadiaDoCartaoDoDono", async () => {
  assert.equal((precos as Record<string, unknown>).estadiaDoCartaoDoDono, undefined);
  const col = (await import("../../lib/anuncio/passo10-colunas.ts")) as Record<string, unknown>;
  assert.equal(col.precosDaPrevia, undefined);
});
