/*
  A20 (auditoria pública 03 do Astra; decisão do coordenador, 16/12). O anúncio passa a mostrar "Valor por 1 mês: R$ 3.960
  aprox." e, logo por baixo, "Total da estadia, com as limpezas: R$ 4.660 aprox." (os números do anúncio de exemplo
  auditado, ube-001; os valores saem da mesma função de preço do anúncio). As limpezas ficam na linha delas.
  Trava: a palavra "Total" só aparece num valor que inclui todos os custos obrigatórios da estadia.
  Fora desta trava (fica nas Dúvidas do PR): o "Total por mês" (a soma das parcelas do mês) e o cartão da busca.
  Roda: node --test --experimental-strip-types src/components/property/a20-valor-e-total.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as modelo from "../../lib/cartao-modelo.ts";
import { estadiaDoImovel, estadiaDoImovelEmDias } from "../../lib/precos.ts";
import { SAMPLE_PROPERTIES } from "../../lib/properties.ts";
import { composicaoDeCustos } from "../../lib/anuncio/composicao-custos.ts";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";
import type { Property } from "../../lib/types.ts";

register("./i3-render-harness/loader.mjs", import.meta.url);
type Comp = (p: Record<string, unknown>) => null;
const { PriceCard } = (await import("./price-card.tsx")) as unknown as { PriceCard: Comp };
const { ComposicaoCustos } = (await import("./composicao-custos.tsx")) as unknown as { ComposicaoCustos: Comp };

const M = modelo as unknown as Record<string, unknown>;
type Linha = { rotulo: string; valor: string; numero: number; texto: string };
type VT = { valor: Linha; total: Linha };
const valorETotal = (p: Property, meses: number, dias: number | null = null) =>
  (M.valorETotalDoAnuncio as ((p: Property, m: number, d?: number | null) => VT) | undefined)?.(p, meses, dias);
const SEM_NBSP = (s: string) => s.replace(/ /g, " ");
const texto = (s: string) => SEM_NBSP(s).replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const imovel = (id: string) => SAMPLE_PROPERTIES.find((p) => p.id === id)! as Property;
const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));
const numeroBR = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));

test("A20-1: no anúncio auditado (ube-001, 1 mês), os dois textos fechados, da função de preço do anúncio", () => {
  const p = imovel("ube-001");
  const vt = valorETotal(p, 1);
  assert.ok(vt, "falta valorETotalDoAnuncio em cartao-modelo");
  assert.equal(SEM_NBSP(vt.valor.texto), "Valor por 1 mês: R$ 3.960 aprox.");
  assert.equal(SEM_NBSP(vt.total.texto), "Total da estadia, com as limpezas: R$ 4.660 aprox.");
  assert.equal(vt.total.numero, estadiaDoImovel(p, 1)!.total, "o total é o da regra única da estadia (com as limpezas)");
});

test("A20-2: o total é sempre o valor + as limpezas, para meses e para datas; sem limpezas, só 'Total da estadia'", () => {
  for (const id of ["ube-001", "ube-002", "ube-003"]) {
    const p = imovel(id);
    const limp = modelo.limpezasUnicasDoAnuncio(p)?.valor ?? 0;
    for (const meses of [1, 3, 6]) {
      const vt = valorETotal(p, meses)!;
      assert.equal(vt.total.numero, Math.round((vt.valor.numero + limp) * 100) / 100, `${id} ${meses}m`);
      assert.equal(vt.total.numero, estadiaDoImovel(p, meses)!.total, `${id} ${meses}m: regra única`);
      assert.match(SEM_NBSP(vt.valor.texto), new RegExp(`^Valor por ${meses} ${meses === 1 ? "mês" : "meses"}: R\\$ `));
    }
    const vd = valorETotal(p, 1, 43)!;
    assert.equal(vd.total.numero, estadiaDoImovelEmDias(p, 43)!.total, `${id} 43 dias: regra única`);
    assert.match(SEM_NBSP(vd.valor.texto), /^Valor por 43 dias: R\$ /);
  }
  const sem = { ...imovel("ube-001"), id: "a20-sem", prepFee: 0, checkoutCleaningEnabled: false, checkoutCleaningFee: 0 } as Property;
  const vs = valorETotal(sem, 1)!;
  assert.match(SEM_NBSP(vs.total.texto), /^Total da estadia: R\$ /);
  assert.equal(vs.total.numero, vs.valor.numero);
});

/** Todo "Total …: R$ X" do texto; o "Total por mês" (a soma do mês) fica de fora desta trava (Dúvidas do PR). */
function totais(t: string): { rotulo: string; numero: number }[] {
  return [...t.matchAll(/(Total(?! por mês)[^:R]*?):?\s*R\$ ([\d.]+(?:,\d{2})?)/g)].map((m) => ({ rotulo: m[1].trim(), numero: numeroBR(m[2]) }));
}

test("A20-3 (trava): no anúncio, a palavra 'Total' só aparece num valor com todos os custos obrigatórios da estadia", () => {
  for (const id of ["ube-001", "ube-002", "ube-003"]) {
    const p = imovel(id);
    for (const [meses, dias] of [[1, null], [3, null], [1, 43]] as const) {
      const vt = valorETotal(p, meses, dias)!;
      const caixa = texto(renderToStaticMarkup(h(PriceCard as never, { property: p, actions: null, meses, dias } as never)));
      assert.ok(caixa.includes(SEM_NBSP(vt.valor.texto)), `${id} ${meses}/${dias}: a caixa mostra o Valor por …`);
      assert.ok(caixa.includes(SEM_NBSP(vt.total.texto)), `${id} ${meses}/${dias}: a caixa mostra o Total da estadia`);
      assert.ok(caixa.indexOf(SEM_NBSP(vt.valor.texto)) < caixa.indexOf(SEM_NBSP(vt.total.texto)), "o total vem logo por baixo do valor");
      const achados = totais(caixa);
      assert.ok(achados.length >= 1);
      for (const a of achados) assert.equal(a.numero, vt.total.numero, `${id} ${meses}/${dias}: "${a.rotulo}" sem todos os custos`);
    }
    const min = valorETotal(p, modelo.totalDoCartao(p).meses)!; // a composição mostra a estadia mínima
    const comp = texto(renderToStaticMarkup(h(ComposicaoCustos as never, { property: p } as never)));
    const cc = composicaoDeCustos(p) as unknown as Record<string, string>;
    assert.equal(SEM_NBSP(cc.rotuloPeriodo), min.valor.rotulo);
    assert.ok(comp.includes(SEM_NBSP(min.total.texto).split(": ")[0]), `${id}: a composição mostra o total da estadia`);
    for (const a of totais(comp)) assert.equal(a.numero, min.total.numero, `${id} composição: "${a.rotulo}" sem todos os custos`);
  }
});

test("A20-4: as telas do anúncio leem a função única (valorETotalDoAnuncio), não o texto do total do cartão", () => {
  for (const f of ["src/components/property/caixa-do-total.tsx", "src/lib/anuncio/composicao-custos.ts", "src/app/(public)/imoveis/[id]/property-detail.tsx"]) {
    const s = ler(f);
    assert.doesNotMatch(s, /totalDaPagina\(|rotuloPeriodoMinimo\(/, f);
  }
  assert.match(ler("src/app/(public)/imoveis/[id]/property-detail.tsx"), /textoDoTotal: valorETotalDoAnuncio\(property, meses, estadiaSelecao\?\.dias \?\? null\)\.valor\.texto/);
  assert.match(ler("src/components/property/caixa-do-total.tsx"), /data-testid="cartao-lateral-estadia-total"/);
});
