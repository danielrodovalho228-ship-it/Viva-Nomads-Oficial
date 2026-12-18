/*
  E1294 (exemplos honestos) — a regra pura e de onde ela lê.
   • H1: haImovelReal(lista, ehExemplo) é verdadeira com pelo menos um imóvel real; com lista vazia ou só exemplos, falsa.
   • H2: a home e a página do anúncio calculam a regra sobre listProperties() SEM incluirTeste (um anúncio de QA nunca
     conta como real) e passam o resultado adiante (AtalhosCategoria / PropertyDetail).
  Roda: node --test src/lib/busca/e1294-ha-imovel-real.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { haImovelReal, TEXTO_ATALHOS_SO_EXEMPLOS } from "./exemplos-e-pedido.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ex = (x: { id: string }) => !/^[0-9a-f-]{36}$/.test(x.id);
const REAL = { id: "0b6f8a52-7c1e-4d3a-9f00-1234567890ab" };

test("H1: haImovelReal — só exemplos ou vazia => false; um real (em qualquer posição) => true", () => {
  assert.equal(haImovelReal([], ex), false);
  assert.equal(haImovelReal([{ id: "ube-001" }, { id: "ube-003" }], ex), false);
  assert.equal(haImovelReal([REAL], ex), true);
  assert.equal(haImovelReal([{ id: "ube-001" }, REAL], ex), true);
  assert.equal(haImovelReal([REAL, { id: "ube-002" }], ex), true);
});

test("H1: o texto dos atalhos é o do coordenador, literal", () => {
  assert.equal(TEXTO_ATALHOS_SO_EXEMPLOS, "Contagens dos anúncios de exemplo");
});

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));

test("H2: a home calcula haReal sobre listProperties() sem incluirTeste e o entrega aos atalhos", () => {
  const f = ler("app/(public)/page.tsx");
  assert.doesNotMatch(f, /incluirTeste/);
  assert.match(f, /const todos = await listProperties\(\);/);
  assert.match(f, /haImovelReal\(todos, \(p\) => isExemplo\(p\.id\)\)/);
  assert.match(f, /<AtalhosCategoria imoveis=\{todos\} haReal=\{haReal\} \/>/);
});

test("H2: a página do anúncio calcula haReal sobre listProperties() (antes de tirar o próprio anúncio) e o entrega ao PropertyDetail", () => {
  // Asserção alterada (página nova do anúncio, fatia 3): a leitura dos dados saiu da page.tsx para lib/data/dados-do-anuncio.ts, a função partilhada pelas duas páginas; a trava lê as duas.
  const f = (ler("app/(public)/imoveis/[id]/page.tsx") + ler("lib/data/dados-do-anuncio.ts"));
  assert.doesNotMatch(f, /incluirTeste/);
  assert.match(f, /Promise\.all\(\[\s*listProperties\(\),/);
  assert.match(f, /const haReal = haImovelReal\(similares, \(p\) => isExemplo\(p\.id\)\);/);
  assert.match(f, /<PropertyDetail [^>]*haReal=\{haReal\}/);
});
