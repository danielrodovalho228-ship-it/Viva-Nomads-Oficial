/*
  E1326, ponto 5 — o sitemap: os anúncios reais publicados entram automaticamente; os de exemplo e os de teste nunca.
  A trava prova os dois lados com um anúncio real semeado ao lado de um exemplo, de um com a marca de teste no título e
  de um de conta de teste (deTeste), e confere que o sitemap.ts usa estas funções.
  Roda: node --test src/lib/seo/e1326-sitemap-anuncios.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { anunciosDoSitemap, rotasDosAnuncios } from "./sitemap-anuncios.ts";

const SITE = "https://vivanomads.com.br";
const REAL = { id: "22222222-2222-4222-8222-222222222222", title: "Studio mobiliado no Centro", createdAt: "2026-12-01T10:00:00Z" };
const semeados = [
  REAL,
  { id: "ube-001", title: "Apartamento de exemplo" },
  { id: "33333333-3333-4333-8333-333333333333", title: "[TESTE] Apartamento do QA" },
  { id: "44444444-4444-4444-8444-444444444444", title: "Casa da conta de teste", deTeste: true },
];

test("o anúncio real semeado entra, com o endereço e a data real de cadastro", () => {
  const rotas = rotasDosAnuncios(SITE, semeados);
  assert.deepEqual(rotas.map((r) => r.url), [`${SITE}/imoveis/${REAL.id}`]);
  assert.equal(rotas[0].lastModified?.toISOString(), "2026-12-01T10:00:00.000Z");
});

test("exemplo, marca de teste no título e conta de teste nunca entram", () => {
  const ids = anunciosDoSitemap(semeados).map((p) => p.id);
  for (const fora of ["ube-001", "33333333-3333-4333-8333-333333333333", "44444444-4444-4444-8444-444444444444"]) assert.ok(!ids.includes(fora), fora);
  assert.deepEqual(rotasDosAnuncios(SITE, semeados.slice(1)), []);
});

test("o sitemap.ts usa as funções (a mesma lista vai para os imóveis e para os bairros)", () => {
  const s = readFileSync(new URL("../../app/sitemap.ts", import.meta.url), "utf8");
  assert.match(s, /const properties = anunciosDoSitemap\(await listProperties\(\)\);/);
  assert.match(s, /const propertyRoutes = rotasDosAnuncios\(SITE_URL, properties\);/);
});
