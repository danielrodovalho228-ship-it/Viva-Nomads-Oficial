/*
  Página nova do anúncio, fatia 3 (cura do DEFEITO da Pista 3, mutante N3): a estrela da nota das Avaliações.
  Regra (textoNotaPublica / MINIMO_AVALIACOES_PARA_MEDIA): a média, e a estrela com ela, só a partir de 5 avaliações;
  abaixo disso, só a contagem, sem a estrela. Sem a prop notaPublica, o bloco fica como na página de hoje (com a estrela).
  Prova de RENDERIZAÇÃO do reviews.tsx real (harness da casa: só as bordas são dublês; cada ícone lucide vira
  <svg data-icone="Nome">).
  Roda: node --test src/components/property/reviews-estrela.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type JSX } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SAMPLE_PROPERTIES } from "../../lib/properties.ts";
import { MINIMO_AVALIACOES_PARA_MEDIA, textoNotaPublica } from "../../lib/anuncio/pagina-nova.ts";
import type { Property, Review } from "../../lib/types.ts";

register("./e1454-render-harness/loader.mjs", import.meta.url);

const { Reviews } = await import("./reviews.tsx");

type C = (p: Record<string, unknown>) => JSX.Element | null;
const r = (C: unknown, p: Record<string, unknown>) => renderToStaticMarkup(h(C as C, p));
const ube003 = SAMPLE_PROPERTIES.find((p) => p.id === "ube-003")!;
const rev = (i: number): Review =>
  ({ id: `r${i}`, author: `Autor ${i}`, rating: 4, comment: `Comentário ${i}.`, date: `2026-0${(i % 9) + 1}-01` }) as Review;
// Um id real (UUID): com id de exemplo (isExemplo), notaDoImovel lê o resumo fixo do exemplo, não as avaliações.
const comN = (n: number): Property => ({ ...ube003, id: "3f1c2a4e-5b6d-4e7f-8a9b-0c1d2e3f4a5b", rating: 0, reviewCount: n, reviews: Array.from({ length: n }, (_, i) => rev(i)) }) as Property;

/** O conteúdo do span da nota (data-testid="avaliacoes-nota"). */
function nota(html: string): string {
  const m = html.match(/<span[^>]*data-testid="avaliacoes-nota"[^>]*>([\s\S]*?)<\/span>/);
  assert.ok(m, "falta o span avaliacoes-nota");
  return m[1];
}
const temEstrela = (s: string) => /data-icone="Star"/.test(s);

test("o limiar da estrela é o mesmo da média: 5", () => {
  assert.equal(MINIMO_AVALIACOES_PARA_MEDIA, 5);
});

test("N3: com a notaPublica e menos de 5 avaliações, só a contagem e SEM a estrela", () => {
  for (const n of [1, 2, 4]) {
    const p = comN(n);
    const s = nota(r(Reviews, { property: p, notaPublica: textoNotaPublica(p) }));
    assert.equal(temEstrela(s), false, `${n} avaliação(ões): a estrela não pode aparecer`);
    assert.match(s, new RegExp(`${n} avalia`), `${n} avaliação(ões): falta a contagem`);
  }
});

test("N3: com a notaPublica e 5 ou mais avaliações, a nota COM a estrela", () => {
  for (const n of [5, 6]) {
    const p = comN(n);
    const s = nota(r(Reviews, { property: p, notaPublica: textoNotaPublica(p) }));
    assert.equal(temEstrela(s), true, `${n} avaliações: falta a estrela`);
    assert.match(s, /4,0/, `${n} avaliações: falta a média`);
  }
});

test("sem a prop notaPublica (página de hoje), a estrela fica como antes, mesmo abaixo de 5", () => {
  const s = nota(r(Reviews, { property: comN(2) }));
  assert.equal(temEstrela(s), true);
});
