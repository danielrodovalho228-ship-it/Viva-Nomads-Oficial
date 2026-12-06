/*
  E1297 (a) — /para-proprietarios partilhava sem imagem: a página define o próprio `openGraph`, e no Next o `openGraph` de
  um segmento SUBSTITUI o de cima por inteiro (docs: generate-metadata, "Overwriting fields"), levando junto a imagem da
  raiz. A página passa a declarar a imagem de partilha da casa (/opengraph-image), como /cidades/[cidade] já faz.
  Roda: node --test src/lib/seo/e1297a-og-para-proprietarios.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pagina = readFileSync(new URL("../../app/(public)/para-proprietarios/page.tsx", import.meta.url), "utf8");
const metadata = pagina.slice(pagina.indexOf("export const metadata"), pagina.indexOf("};", pagina.indexOf("export const metadata")));

test("o openGraph de /para-proprietarios declara a imagem de partilha da casa, 1200×630, com texto alternativo", () => {
  const og = metadata.slice(metadata.indexOf("openGraph:"));
  assert.match(og, /images: \[\{ url: "\/opengraph-image", width: 1200, height: 630, alt: "[^"]{10,}" \}\]/);
});

test("a imagem é a gerada pela raiz (o ficheiro existe e tem 1200×630)", () => {
  const raiz = readFileSync(new URL("../../app/opengraph-image.tsx", import.meta.url), "utf8");
  assert.match(raiz, /export const size = \{ width: 1200, height: 630 \}/);
});
