/*
  "Conferência de entrada" → "Vistoria de entrada" no texto público (Gerente, 14/12/2026: a decisão do Daniel — CK-22 —
  e a autorização dada à Code 2; a palavra muda em todo o lado nesse sentido). A parte desta pista é o texto público:
  /guias (a lista e o guia da vistoria), /precos, o llms.txt, os resumos do anúncio e o anúncio de exemplo. O painel e o
  menu são das pistas donas. O endereço do guia (slug) fica, para os links não quebrarem.
  Roda: node --test src/lib/vistoria-entrada-publico-guardas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { GUIAS, textoDoGuia } from "./guias/guias.ts";

const PUBLICOS = [
  "../app/(public)/guias/page.tsx",
  "./guias/guias.ts",
  "./seo/llms.ts",
  "./precos-pagina.ts",
  "../config/exemplo-proprietarios.ts",
  "./anuncio/resumos-imovel.ts",
];

test("1. nenhum texto público diz 'conferência de entrada'", () => {
  for (const rel of PUBLICOS) {
    assert.doesNotMatch(fonteSemComentarios(readFileSync(new URL(rel, import.meta.url), "utf8")), /confer[êe]ncia de entrada/i, rel);
  }
});

test("2. o guia chama-se 'Como funciona a vistoria de entrada' e mantém o endereço", () => {
  const g = GUIAS.find((x) => x.slug === "como-funciona-a-conferencia-de-entrada");
  assert.ok(g, "o endereço do guia não muda");
  assert.equal(g.titulo, "Como funciona a vistoria de entrada");
  assert.match(textoDoGuia(g), /A vistoria de entrada vale até 48 horas depois do início do contrato\./);
});
