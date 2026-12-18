import { test, expect } from "@playwright/test";
import { areaDeToque } from "../fixtures/area-toque";
import { authFile } from "../fixtures/auth";

/*
  T1699 — E1046: no celular (390 px, toque), o logo do topo do painel tem 44 px de altura na própria âncora e a área de
  toque real de 44 × 44 (helper do E1033). Antes: 153 × 32 — o mesmo defeito que o E960 corrigiu no site público.
*/
for (const papel of ["inquilino", "proprietario"] as const) {
  test.describe(`T1699 — logo do painel em toque (${papel})`, () => {
    test.use({ storageState: authFile(papel), viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test("o logo do topo do painel tem 44 px e a área de toque real", async ({ page }) => {
      // Asserção alterada (E1427, Daniel 11/12, e SEQ-1, 16/12): a 390 a faixa do /dashboard não desenha o logo (sino ·
      // nome da tela · foto · ≡); o logo do painel no celular vive nas telas com cabeça própria (a Conta e as telas do
      // menu; desde o §45 (b), todas as telas do painel). Mede-se lá, com a mesma regra: 44 px na âncora e área de toque 44×44.
      await page.goto("/dashboard/conta", { waitUntil: "domcontentloaded" });
      const logo = page.getByTestId("mu-faixa").locator("a[data-logo]:visible").first();
      await expect(logo).toBeVisible({ timeout: 30_000 });
      const caixa = await logo.boundingBox();
      expect(Math.round(caixa?.height ?? 0), "altura do retângulo da âncora do logo").toBeGreaterThanOrEqual(44);
      expect((await areaDeToque(logo)).faltam, "logo do painel: área de toque 44×44").toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    });
  });
}
