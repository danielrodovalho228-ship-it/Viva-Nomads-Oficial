import { test, expect } from "@playwright/test";
// ENSAIO da Pista 3 (nunca mergear): A6 — a ligação ao perfil de exemplo existe no lab? E o perfil abre (não 404)?
for (const largura of [390, 1280]) {
  test(`A6 ligação ao perfil (${largura})`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 900 });
    await page.goto("/parceiros/avaliadores", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("recrutamento-avaliador")).toBeVisible({ timeout: 30_000 });
    const lig = page.getByTestId("recrutamento-perfil-exemplo");
    const n = await lig.count();
    const href = n ? await lig.locator("a").getAttribute("href") : null;
    const cheios = await page.getByTestId("recrutamento-avaliador").evaluate((r) =>
      Array.from(r.querySelectorAll("a,button")).filter((e) => { const c = getComputedStyle(e); return c.backgroundColor !== "rgba(0, 0, 0, 0)" && c.backgroundColor !== "transparent"; }).length);
    const caixa = n ? await lig.locator("a").boundingBox() : null;
    console.log(`A6|${largura}|ligacao=${n}|href=${href}|cheios=${cheios}|alvo=${caixa ? Math.round(caixa.height) : "-"}`);
    if (href) {
      const r = await page.goto(href, { waitUntil: "domcontentloaded" });
      console.log(`A6|${largura}|status=${r?.status()}`);
      await expect(page.locator(`[data-testid="avaliador-publico"], [data-testid="avaliador-perfil-publico"]`)).toBeVisible({ timeout: 30_000 });
      const corpo = await page.locator("body").innerText();
      console.log(`A6|${largura}|contrat=${/contrat/i.test(corpo)}|novo=${corpo.includes("Este avaliador ainda não tem avaliações.")}`);
    }
  });
}
