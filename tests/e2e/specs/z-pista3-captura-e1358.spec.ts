import { test, expect } from "@playwright/test";
// Pista 3 (ensaio, não vai para a main): capturas da /buscar para a matriz de conformidade com os mockups busca-card-ff.
for (const [w, h] of [[390, 2272], [768, 1600], [1280, 1280], [1920, 1280]] as const) {
  test(`captura /buscar ${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("card-resultado").first()).toBeVisible({ timeout: 20_000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `tests/e2e/.artifacts/pista3-e1358/buscar-${w}.png` });
    await page.getByTestId("cartao-imovel").first().screenshot({ path: `tests/e2e/.artifacts/pista3-e1358/cartao1-${w}.png` });
  });
}
