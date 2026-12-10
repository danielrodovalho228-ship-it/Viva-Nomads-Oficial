import { test, expect } from "@playwright/test";
import { createHash } from "node:crypto";

// Sonda da Pista 3 (ORDEM-DUET-2237, de novo sobre o #4500 com a pronta() curada), só no ramo de ensaio: o mesmo caminho da t263-01, medindo a rolagem e o botão
// "Fale com a Viva" no instante da captura de página inteira.
async function pronta(page: import("@playwright/test").Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = "auto";
  });
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 150));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(800);
  await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 5_000 }).toBe(0);
}
for (const largura of [1280, 390]) {
  test.describe(`sonda t263 ${largura}`, () => {
    test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: largura, height: largura === 390 ? 844 : 900 } });
    for (let n = 1; n <= 4; n++) {
      test(`volta ${n}`, async ({ page }) => {
        await page.addInitScript(() => localStorage.removeItem("vn:ultima-busca"));
        await page.goto("/imoveis/ube-001", { waitUntil: "networkidle" });
        await pronta(page);
        const m = await page.evaluate(() => {
          const b = document.querySelector(".vn-viva-flut")?.getBoundingClientRect();
          return { scrollY: window.scrollY, smooth: getComputedStyle(document.documentElement).scrollBehavior, fabTop: b?.top, fabBottom: b?.bottom, alt: document.body.scrollHeight };
        });
        const img = await page.screenshot({ fullPage: true, animations: "disabled", caret: "hide", scale: "css" });
        const depois = await page.evaluate(() => window.scrollY);
        console.log(`SONDA-T263 ${largura} volta=${n} ${JSON.stringify(m)} scrollYdepois=${depois} sha=${createHash("sha256").update(img).digest("hex").slice(0, 8)}`);
      });
    }
  });
}
