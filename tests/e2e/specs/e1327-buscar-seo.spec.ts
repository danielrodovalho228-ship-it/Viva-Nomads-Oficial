import { test, expect } from "@playwright/test";

/*
  E1327 (auditoria SEO 04/12; coordenador, pacote 2, itens 2 e 4) — a /buscar servida, deslogada.
  (b) og:url = o endereço da /buscar (antes, o da página inicial).
  (a) o ItemList só lista anúncios reais: nunca um anúncio de exemplo; e se a vitrine só tem exemplos, não há ItemList
      nenhum (antes: "numberOfItems: 0" numa página com 15 cartões). Os dois casos da função ficam na trava unitária
      (src/lib/seo/e1327-buscar-itemlist-og.test.ts); aqui confere-se a página de verdade, no ambiente em que corre.
*/
test.use({ storageState: { cookies: [], origins: [] } });

// A mesma regra de isExemplo (src/lib/demo-listing.ts): anúncio real tem id UUID; o resto é exemplo.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const idDe = (u: string) => (u.split("/imoveis/")[1] ?? "").split(/[?#]/)[0];

test("E1327: og:url da /buscar e ItemList só com anúncios reais (nenhum, se só houver exemplos)", async ({ page }) => {
  await page.goto("/buscar?local=Uberl%C3%A2ndia");
  const ogUrl = await page.locator('meta[property="og:url"]').getAttribute("content");
  expect(ogUrl ?? "").toMatch(/^https?:\/\/[^/]+\/buscar$/);

  const blocos = await page.locator('script[type="application/ld+json"]').allTextContents();
  const listas = blocos.map((b) => JSON.parse(b)).filter((j) => j["@type"] === "ItemList");
  const cartoes = page.locator('[data-testid="cartao-imovel"]');
  await expect(cartoes.first()).toBeVisible();
  const hrefs = await cartoes.locator("a[href^='/imoveis/']").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
  const soExemplos = hrefs.length > 0 && hrefs.every((h) => !UUID.test(idDe(h)));

  if (soExemplos) {
    expect(listas, "só exemplos na vitrine → sem ItemList").toHaveLength(0);
  } else {
    expect(listas).toHaveLength(1);
    expect(listas[0].numberOfItems).toBeGreaterThan(0);
    for (const item of listas[0].itemListElement) {
      expect(idDe(item.url)).toMatch(UUID);
      expect(item.position).toBeGreaterThan(0);
    }
  }
});
