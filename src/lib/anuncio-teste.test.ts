import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ehAnuncioDeTeste } from "./demo-listing.ts";

test("#fa84ea52: título [TESTE] é anúncio de teste; título normal não", () => {
  assert.equal(ehAnuncioDeTeste("[TESTE] Kitnet no Santa Mônica"), true);
  assert.equal(ehAnuncioDeTeste("  [teste] apto"), true);
  assert.equal(ehAnuncioDeTeste("Apartamento perto do HC-UFU"), false);
  assert.equal(ehAnuncioDeTeste("Meu teste de [TESTE] no meio"), false);
  assert.equal(ehAnuncioDeTeste(null), false);
});

test("#fa84ea52: '[TESTE QA] …', '[QA] x' e '[TEST] y' também são anúncio de teste (fonte única)", () => {
  assert.equal(ehAnuncioDeTeste("[TESTE QA] Apto perto do HC-UFU"), true);
  assert.equal(ehAnuncioDeTeste("[QA] x"), true);
  assert.equal(ehAnuncioDeTeste("[TEST] y"), true);
  assert.doesNotMatch(readFileSync("src/lib/demo-listing.ts", "utf8"), /\/\^\\s\*\\\[teste/i);
});

test("#fa84ea52: sitemap exclui e página do imóvel marca noindex os anúncios de teste", () => {
  // ASSERÇÃO ALTERADA (E1326, coordenador 04/12): o filtro do sitemap passou para src/lib/seo/sitemap-anuncios.ts (a mesma
  // regra, mais a conta de teste); o sitemap.ts usa-o (trava em src/lib/seo/e1326-sitemap-anuncios.test.ts).
  assert.match(readFileSync("src/lib/seo/sitemap-anuncios.ts", "utf8"), /ehAnuncioDeTeste\(p\.title\)/);
  assert.match(readFileSync("src/app/sitemap.ts", "utf8"), /anunciosDoSitemap\(await listProperties\(\)\)/);
  // E1297 (ORDEM-1760): a regra do teste passou a viver em marcadoComoExemplo (uma fonte só); a página usa-a no noindex.
  assert.match(readFileSync("src/lib/anuncio/metadados-imovel.ts", "utf8"), /return isExemplo\(p\) \|\| ehAnuncioDeTeste\(p\.title\) \|\| donoTeste;/);
  assert.match(readFileSync("src/app/(public)/imoveis/[id]/page.tsx", "utf8"), /const marcado = marcadoComoExemplo\(property, /);
});
