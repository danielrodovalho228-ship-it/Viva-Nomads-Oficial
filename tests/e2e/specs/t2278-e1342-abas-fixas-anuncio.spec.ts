import { test, expect, type Page } from "@playwright/test";

/*
  T2278 — E1342 (achado do Daniel no uso real, 05/12): na ficha do imóvel a 390 px, a barra de abas fixa não deixa
  faixa nenhuma entre ela e o cabeçalho preso por onde o conteúdo passe cortado — no site e no modo app (cookie vn_app,
  o mesmo que o app marca). E, ao tocar em cada aba, o título da secção fica abaixo da barra.
*/
test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

async function medir(page: Page) {
  return page.evaluate(() => {
    const abas = document.querySelector('[data-testid="nav-secoes"]')!.getBoundingClientRect();
    // O cabeçalho preso visível no topo (o do site ou o do app).
    const topo = [...document.querySelectorAll("header")]
      .filter((h) => { const s = getComputedStyle(h); return (s.position === "sticky" || s.position === "fixed") && s.display !== "none" && h.getBoundingClientRect().height > 0; })
      .map((h) => h.getBoundingClientRect())
      .sort((a, b) => a.top - b.top)[0];
    return { topoFundo: Math.round(topo?.bottom ?? 0), abasTopo: Math.round(abas.top), abasFundo: Math.round(abas.bottom) };
  });
}

for (const modo of ["site", "app"] as const) {
  test(`E1342 (${modo}, 390 px): as abas encostam ao cabeçalho preso e os títulos ficam abaixo delas`, async ({ page, context, baseURL }) => {
    if (modo === "app") await context.addCookies([{ name: "vn_app", value: "1", url: baseURL ?? "http://localhost:3000" }]);
    await page.goto("/imoveis/ube-001", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("nav-secoes")).toBeVisible();
    // Rola até à localização: as abas ficam presas.
    await page.evaluate(() => window.scrollTo(0, document.getElementById("localizacao")!.getBoundingClientRect().top + scrollY - 300));
    await page.waitForTimeout(400);
    const m = await medir(page);
    // Sem faixa entre o cabeçalho e as abas (no máximo a sobreposição de 1 px da borda).
    expect(m.abasTopo - m.topoFundo, `faixa entre o cabeçalho (${m.topoFundo}) e as abas (${m.abasTopo})`).toBeLessThanOrEqual(0);
    expect(m.topoFundo - m.abasTopo, "as abas não entram por baixo do cabeçalho").toBeLessThanOrEqual(1);
    for (const id of ["localizacao", "avaliacoes", "proprietario"]) {
      await page.locator(`[data-testid="nav-secoes"] a[href="#${id}"]`).click();
      await page.waitForTimeout(1600);
      const r = await page.evaluate((s) => {
        const abas = document.querySelector('[data-testid="nav-secoes"]')!.getBoundingClientRect();
        const t = document.getElementById(s)!.querySelector("h2, h3") ?? document.getElementById(s)!;
        return { abasFundo: abas.bottom, abasTopo: abas.top, titulo: t.getBoundingClientRect().top, sec: document.getElementById(s)!.getBoundingClientRect().top, y: scrollY, hash: location.hash };
      }, id);
      console.log("DIAG", modo, id, JSON.stringify(r), JSON.stringify(m));
      expect.soft(r.titulo, `${id}: o título fica abaixo das abas`).toBeGreaterThanOrEqual(r.abasFundo);
    }
  });
}
