/*
  Pista 3 (mordida do #4838, A20): a A20-3 lê o TEXTO da caixa (sem as etiquetas) e a A20-4 só pede o data-testid na
  fonte. Por isso a linha "Total da estadia, com as limpezas" podia ir para uma etiqueta escondida (class="hidden") e a
  suíte continuava verde. E "Valor por 1 dia" nunca era provado (o plural "1 dias" passava).
  Esta trava renderiza a caixa real e prende a linha do total visível, logo por baixo do valor, e o singular de 1 dia.
  Roda: node --test --experimental-strip-types src/components/property/e4838-total-mostrado-pista3.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { valorETotalDoAnuncio } from "../../lib/cartao-modelo.ts";
import { SAMPLE_PROPERTIES } from "../../lib/properties.ts";
import type { Property } from "../../lib/types.ts";

register("./i3-render-harness/loader.mjs", import.meta.url);
type Comp = (p: Record<string, unknown>) => null;
const { PriceCard } = (await import("./price-card.tsx")) as unknown as { PriceCard: Comp };

const imovel = (id: string) => SAMPLE_PROPERTIES.find((p) => p.id === id)! as Property;
const ESCONDE = /(?:^|\s)(sr-only|hidden|invisible|opacity-0|text-transparent|h-0|w-0|max-h-0|scale-0|collapse)(?=\s|$)/;
const escapar = (t: string) => renderToStaticMarkup(h("i", null, t)).slice(3, -4);

test("P3-1: a linha 'Total da estadia' é uma etiqueta visível própria, logo a seguir à do valor", () => {
  for (const id of ["ube-001", "ube-002", "ube-003"]) {
    const p = imovel(id);
    for (const [meses, dias] of [[1, null], [3, null], [1, 43]] as const) {
      const vt = valorETotalDoAnuncio(p, meses, dias);
      const html = renderToStaticMarkup(h(PriceCard as never, { property: p, actions: null, meses, dias } as never));
      const m = html.match(/<p class="([^"]*)" data-testid="cartao-lateral-estadia-total">([^<]*)<\/p>/);
      assert.ok(m, `${id} ${meses}/${dias}: falta a linha do total`);
      assert.equal(m[2], escapar(vt.total.texto), `${id} ${meses}/${dias}: a linha do total`);
      assert.doesNotMatch(m[1], ESCONDE, `${id} ${meses}/${dias}: a linha do total está escondida`);
      assert.doesNotMatch(html.slice(html.indexOf('data-testid="cartao-lateral-estadia"'), html.indexOf('data-testid="cartao-lateral-estadia-total"')), /aria-hidden="true"[^>]*>[^<]*Total/);
      assert.ok(html.indexOf(`>${escapar(vt.valor.texto)}</span>`) < html.indexOf(m[0]), `${id}: o total vem por baixo do valor`);
    }
  }
});

test("P3-2: 'Valor por 1 dia' no singular, e no plural a partir de 2", () => {
  const p = imovel("ube-001");
  assert.match(valorETotalDoAnuncio(p, 1, 1).valor.rotulo, /^Valor por 1 dia$/);
  assert.match(valorETotalDoAnuncio(p, 1, 2).valor.rotulo, /^Valor por 2 dias$/);
  assert.match(valorETotalDoAnuncio(p, 1).valor.rotulo, /^Valor por 1 mês$/);
  assert.match(valorETotalDoAnuncio(p, 2).valor.rotulo, /^Valor por 2 meses$/);
});
