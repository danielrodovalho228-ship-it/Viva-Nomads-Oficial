import { test } from "@playwright/test";
test.use({ storageState: { cookies: [], origins: [] } });
for (const [w, q] of [[768, ""], [390, ""], [390, "&pet=1"], [390, "&pet=1&garantia=caucao"]] as const) {
  test(`diag ${w}${q}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: w === 768 ? 1024 : 800 });
    await page.goto(`/buscar?local=Uberl%C3%A2ndia${q}`, { waitUntil: "domcontentloaded" });
    await page.getByTestId("titulo-busca").waitFor({ timeout: 30_000 });
    await page.waitForTimeout(3000);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(800);
    const d = await page.evaluate(() => {
      const r = (s: string) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height), pb: getComputedStyle(e).paddingBottom }; };
      const scrollers = [...document.querySelectorAll<HTMLElement>("main *")].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 5).map((e) => (e.dataset.testid || e.tagName) + ":" + e.className.slice(0, 80));
      return { titulo: document.querySelector('[data-testid="titulo-busca"]')?.textContent, vh: innerHeight, sy: Math.round(scrollY), sh: document.documentElement.scrollHeight, pil: r('[data-testid="pilula-mapa-flutuante"]'), rodape: r(".vn-rodape"), footer: r("footer"), main: r("main"), grade: r('[data-testid="grade-resultados"]'), scrollers, abas: r('nav[aria-label="Navegação principal"]') };
    });
    console.log("DIAG", w, q, JSON.stringify(d));
  });
}
