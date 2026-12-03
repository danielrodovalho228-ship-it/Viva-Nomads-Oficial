/*
  E1297 (a), irmão: /empresas partilhava sem imagem pela mesma causa de /para-proprietarios — o `openGraph` do segmento substitui
  o da raiz por inteiro (docs: generate-metadata, "Overwriting fields"). Declara a imagem da casa (/opengraph-image).
  Roda: node --test src/lib/seo/e1297a-og-empresas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pagina = readFileSync(new URL("../../app/(public)/empresas/page.tsx", import.meta.url), "utf8");
const metadata = pagina.slice(pagina.indexOf("export const metadata"), pagina.indexOf("};", pagina.indexOf("export const metadata")));

test("o openGraph de /empresas declara a imagem de partilha da casa, 1200×630, com texto alternativo", () => {
  const og = metadata.slice(metadata.indexOf("openGraph:"));
  assert.match(og, /images: \[\{ url: "\/opengraph-image", width: 1200, height: 630, alt: [^}]{5,} \}\]/);
});
