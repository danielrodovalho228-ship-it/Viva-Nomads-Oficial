import { test, expect } from "@playwright/test";

/*
  E1326 (SEO-1, coordenador 04/12) — a página servida do anúncio. O anúncio de exemplo não leva NENHUMA marcação de
  oferta (nem Offer, nem o imóvel). A forma da marcação dos anúncios reais (Offer → imóvel, preço igual ao da página,
  sem rua nem número, sem aggregateRating sem avaliações) está na trava unitária src/lib/seo/e1326-marcacao-anuncio.test.ts;
  num anúncio real publicado, o Gerente corre o Rich Results Test depois do deploy.
*/
test.use({ storageState: { cookies: [], origins: [] } });

test("E1326: o anúncio de exemplo não tem marcação de oferta", async ({ page }) => {
  await page.goto("/imoveis/ube-001");
  await expect(page.locator("h1").first()).toBeVisible();
  const blocos = await page.locator('script[type="application/ld+json"]').allTextContents();
  const tudo = blocos.join("\n");
  expect(tudo).not.toMatch(/"Offer"|"Apartment"|"House"|"Accommodation"|priceSpecification|aggregateRating/);
});
