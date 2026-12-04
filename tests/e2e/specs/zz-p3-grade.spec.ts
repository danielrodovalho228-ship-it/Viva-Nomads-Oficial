import { test, expect } from "@playwright/test";
/* Sonda Pista 3 (ORDEM-1864, PR 4361): na faixa das categorias de parceiros, nenhum cartão sozinho numa linha (tablet e computador). */
test.use({ storageState: { cookies: [], origins: [] } });
for (const largura of [768, 1024, 1280] as const) {
  test(`faixa de categorias a ${largura} px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 900 });
    await page.goto("/parceiros/buscar", { waitUntil: "domcontentloaded" });
    const cartoes = page.locator('[data-testid^="faixa-categoria-"]');
    await expect(cartoes.first()).toBeVisible({ timeout: 20_000 });
    const tops = await cartoes.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    const linhas = [...tops.reduce((m, t) => m.set(t, (m.get(t) ?? 0) + 1), new Map<number, number>()).values()];
    console.log("LINHAS", largura, tops.length, JSON.stringify(linhas));
    if (tops.length > 1) expect(linhas.filter((n) => n === 1), `linhas ${JSON.stringify(linhas)}`).toEqual([]);
    if (largura === 1280 && tops.length === 7) expect(linhas).toEqual([4, 3]);
  });
}
