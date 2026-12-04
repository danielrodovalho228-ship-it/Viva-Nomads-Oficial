import { test, expect } from "@playwright/test";
/* Sonda Pista 3 (ORDEM-1862, PR 4354): nenhuma página rola de lado, no site todo (sem data-app), a 390 e 1280 px; a vertical continua. */
test.use({ storageState: { cookies: [], origins: [] } });
for (const largura of [390, 1280] as const) {
  for (const caminho of ["/", "/buscar", "/para-proprietarios"]) {
    test(`rolagem lateral — ${caminho} a ${largura} px`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 844 });
      await page.goto(caminho, { waitUntil: "domcontentloaded" });
      await expect(page.locator("main")).toBeVisible();
      const r = await page.evaluate(async () => {
        const largo = document.createElement("div");
        largo.style.cssText = "width:3000px;height:10px;background:red";
        document.body.appendChild(largo);
        window.scrollTo(900, 0);
        await new Promise((f) => setTimeout(f, 100));
        const x = window.scrollX;
        window.scrollTo(0, 400);
        await new Promise((f) => setTimeout(f, 100));
        return { x, y: window.scrollY, html: getComputedStyle(document.documentElement).overflowX, body: getComputedStyle(document.body).overflowX, app: document.documentElement.hasAttribute("data-app") };
      });
      expect(r.app, "site, não o modo app").toBe(false);
      expect(r.x, `scrollX ${JSON.stringify(r)}`).toBe(0);
      expect(r.y, "a rolagem vertical continua").toBeGreaterThan(0);
      expect([r.html, r.body]).toEqual(["clip", "clip"]);
    });
  }
}
