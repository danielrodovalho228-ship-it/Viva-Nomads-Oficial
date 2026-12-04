/*
  E1297 perna B (RELATORIO-Z-005, achado classe B): os 15 anúncios de exemplo apareciam na prévia de partilha como ofertas
  reais (título, descrição e imagem sem dizer que é exemplo). Agora:
    P1 título e descrição de partilha (Open Graph e Twitter) dos 15 exemplos começam por dizer que é exemplo;
    P2 o anúncio real fica exactamente como era;
    P3 a página usa os textos de partilha no openGraph e no twitter (a aba e a meta description seguem as regras de sempre);
    P4 a imagem da prévia do exemplo leva a marca visível, e a do real não.
  Roda: node --test src/lib/anuncio/e1297-previa-exemplo.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SAMPLE_PROPERTIES } from "../properties.ts";
import { LIMITE_META } from "../seo/meta-descricao.ts";
import {
  MARCA_EXEMPLO_PREVIA,
  descricaoAbaImovel,
  descricaoPartilhaImovel,
  tituloAbaImovel,
  tituloPartilhaImovel,
} from "./metadados-imovel.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const real = { ...SAMPLE_PROPERTIES[0], id: "3f1c2a9e-8b7d-4c6e-9a1f-2b3c4d5e6f70" };

test("P1 — os 15 exemplos: título e descrição de partilha começam por 'Anúncio de exemplo'", () => {
  assert.equal(SAMPLE_PROPERTIES.length, 15);
  for (const p of SAMPLE_PROPERTIES) {
    const t = tituloPartilhaImovel(p);
    assert.equal(t, `Anúncio de exemplo · ${tituloAbaImovel(p)}`, p.id);
    const d = descricaoPartilhaImovel(p);
    assert.ok(d.startsWith("Anúncio de exemplo, não está para alugar. Imóvel mobiliado em "), `${p.id}: ${d}`);
    assert.ok(d.length <= LIMITE_META, `${p.id}: ${d.length} caracteres`);
  }
});

test("P2 — o anúncio real (id UUID): os textos de partilha são os de sempre", () => {
  assert.equal(tituloPartilhaImovel(real), tituloAbaImovel(real));
  assert.equal(descricaoPartilhaImovel(real), descricaoAbaImovel(real));
  assert.doesNotMatch(tituloPartilhaImovel(real), /exemplo/i);
});

test("P3 — a página põe os textos de partilha no openGraph e no twitter; a aba segue com o título de sempre", () => {
  const pagina = ler("src/app/(public)/imoveis/[id]/page.tsx");
  const ini = pagina.indexOf("export async function generateMetadata");
  const meta = pagina.slice(ini, pagina.indexOf("\n}\n", ini));
  assert.match(meta, /const partilha = \{ title: tituloPartilhaImovel\(property\), description: descricaoPartilhaImovel\(property\) \};/);
  assert.match(meta, /openGraph: \{\s*\.\.\.partilha,/);
  assert.match(meta, /twitter: \{ card: "summary_large_image", \.\.\.partilha \}/);
  assert.match(meta, /const title = tituloAbaImovel\(property\);/);
  assert.match(meta, /const description = descricaoAbaImovel\(property\);/);
});

test("P4 — a imagem da prévia do exemplo leva a marca visível; a do real não", () => {
  assert.equal(MARCA_EXEMPLO_PREVIA, "ANÚNCIO DE EXEMPLO · não está para alugar");
  const og = ler("src/app/(public)/imoveis/[id]/opengraph-image.tsx");
  assert.match(og, /const exemplo = isExemplo\(id\);/, "decide pelo id, mesmo sem o imóvel carregado");
  assert.match(og, /\{exemplo && \(/);
  assert.match(og, /\{MARCA_EXEMPLO_PREVIA\}/);
  const marca = og.indexOf("{MARCA_EXEMPLO_PREVIA}");
  assert.ok(og.lastIndexOf("{exemplo && (", marca) > 0, "a marca só existe dentro do ramo do exemplo");
});
