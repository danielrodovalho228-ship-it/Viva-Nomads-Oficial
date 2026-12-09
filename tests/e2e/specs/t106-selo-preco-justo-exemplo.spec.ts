import { test, expect } from "@playwright/test";

/**
 * T106 — Selo "Preço justo" no anúncio de exemplo ube-001 (ordem 3185f08d). Sem login nem banco:
 * o exemplo ganha o selo pelo critério real (E399-B: total por mês, com as contas, ≤ equivalente informado) no cartão
 * da /buscar e na página.
 * Outro exemplo (sem valor do Airbnb) não ganha. 360, 390 e 1280 px sem rolagem lateral.
 */
for (const largura of [360, 390, 1280]) {
  test.describe(`T106 — Selo nos exemplos (${largura}px)`, () => {
    test.use({ viewport: { width: largura, height: 900 } });

    test("a página do ube-001 mostra o selo (o cartão da busca não, E1358); o selo não quebra linha", async ({ page }) => {
      await page.goto("/buscar?exemplos=1");
      const cartao = page.locator('a[href="/imoveis/ube-001"]').first();
      await expect(cartao).toBeVisible();
      // Asserção alterada (E1358, 07/12): sobre a foto do cartão fica só o nível e o coração; o selo "Preço justo" mora
      // na página do imóvel (o critério E399-B não muda).
      await expect(cartao.getByTestId("selo-preco-justo")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

      await page.goto("/imoveis/ube-001");
      const seloPagina = page.getByTestId("selo-preco-justo").first();
      await expect(seloPagina).toBeVisible();
      expect((await seloPagina.boundingBox())!.height).toBeLessThan(34); // uma linha só
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });

    test("outro exemplo, sem valor do Airbnb, não tem selo", async ({ page }) => {
      await page.goto("/imoveis/ube-002");
      await expect(page.locator("h1").first()).toBeVisible();
      await expect(page.getByTestId("selo-preco-justo")).toHaveCount(0);
    });
  });
}
