import { test, expect } from "@playwright/test";
// ENSAIO da Pista 3 (nunca mergear): A4 — o bloco da avaliação de teste no lab, a 390 e 1280 (medidas).
for (const largura of [390, 1280]) {
  test(`A4 bloco (${largura})`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 900 });
    await page.goto("/parceiros/avaliadores", { waitUntil: "domcontentloaded" });
    const b = page.getByTestId("recrutamento-teste");
    await expect(b).toBeVisible({ timeout: 30_000 });
    const passos = await b.locator("ol > li").count();
    const laudo = await page.getByTestId("recrutamento-laudo").locator("li").count();
    const cheios = await page.getByTestId("recrutamento-avaliador").evaluate((r) =>
      Array.from(r.querySelectorAll("a,button")).filter((e) => { const c = getComputedStyle(e).backgroundColor; return c !== "rgba(0, 0, 0, 0)" && c !== "transparent"; }).length);
    const doc = await page.evaluate(() => document.documentElement.scrollWidth);
    const ordem = await page.evaluate(() => ["recrutamento-pagamento", "recrutamento-teste", "recrutamento-faixa"].map((t) => document.querySelector(`[data-testid="${t}"]`)?.getBoundingClientRect().top ?? -1));
    console.log(`A4|${largura}|passos=${passos}|laudo=${laudo}|cheios=${cheios}|doc=${doc}|ordem=${ordem.map(Math.round).join(",")}`);
    await b.screenshot({ path: `tests/laboratorio/saida/a4-${largura}.png` });
    expect(passos).toBe(4); expect(laudo).toBe(5); expect(doc).toBeLessThanOrEqual(largura);
  });
}
