import { test, expect } from "@playwright/test";
/* Pista 3 — ORDEM-2400: a foto "depois" do E1405 a 390 × 844 (de 50 em 50 px) e a sonda do recarregar já rolado. */
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
test("sonda E1405 depois", async ({ page }) => {
  await page.goto("/buscar", { waitUntil: "domcontentloaded" });
  await expect(page.locator('[data-testid="card-resultado"]').first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(800);
  for (let y = 0; y <= 700; y += 50) {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.waitForTimeout(350);
    const m = await page.evaluate(() => {
      const r = (s: string) => { const e = document.querySelector(s) as HTMLElement | null; if (!e) return null; const st = getComputedStyle(e); if (st.visibility === "hidden" || st.display === "none") return null; const b = e.getBoundingClientRect(); return b.height ? b : null; };
      const c = r('[data-testid="card-resultado"]'), f = r('[data-testid="busca-topo-fixo"]'), p = r('[data-testid="pilula-mapa-flutuante"]'), a = r("nav[aria-label='Navegação principal']");
      const x = (u: DOMRect | null) => (c && u ? Math.max(0, Math.round(Math.min(c.bottom, u.bottom) - Math.max(c.top, u.top))) : 0);
      const fx = document.querySelector('[data-testid="busca-topo-fixo"]') as HTMLElement;
      return { cartao: c && `${Math.round(c.top)}–${Math.round(c.bottom)}`, faixa: f && `${Math.round(f.top)}–${Math.round(f.bottom)} (alt ${Math.round(f.height)}):${x(f)}`, presa: fx?.dataset.presa, borda: getComputedStyle(fx).borderBottomColor, pilula: p ? `${Math.round(p.top)}–${Math.round(p.bottom)}:${x(p)}` : "escondida", abas: a && `${Math.round(a.top)}–${Math.round(a.bottom)}:${x(a)}` };
    });
    console.log(`SONDA y=${y} ${JSON.stringify(m)}`);
  }
  await page.evaluate(() => window.scrollTo(0, 300));
  await page.waitForTimeout(400);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator('[data-testid="card-resultado"]').first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1200);
  const v = await page.evaluate(() => ({ y: window.scrollY, presa: (document.querySelector('[data-testid="busca-topo-fixo"]') as HTMLElement)?.dataset.presa, pil: (document.querySelector('[data-testid="pilula-mapa-flutuante"]') as HTMLElement)?.dataset.escondida }));
  console.log(`SONDA recarregar-rolado ${JSON.stringify(v)}`);
  if (v.y > 0) expect(v.presa, "recarregada já rolada, a faixa presa tem a borda").toBe("1");
});
