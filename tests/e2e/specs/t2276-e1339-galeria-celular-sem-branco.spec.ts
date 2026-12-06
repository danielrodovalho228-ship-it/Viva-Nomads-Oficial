import { test, expect } from "@playwright/test";

/*
  T2276 — E1339 (ORDEM-DUET-1947; número anunciado no PR, a confirmar pela Pista 3) @E1339 @ao-vivo-seguro
  Regra: no celular, o carrossel do anúncio pede a foto anterior, a visível e as duas seguintes antes de o deslize lá
  chegar — deslizar não mostra o quadro branco. No computador o carrossel está escondido e não pede fotos adiante.
  Cada imagem leva 800 ms a chegar (rede de celular): sem isso as fotos locais chegam antes de qualquer medida.
  Visitante, só leitura, num navegador novo por largura.
*/
test.use({ storageState: { cookies: [], origins: [] } });

async function anuncioComFotos(page: import("@playwright/test").Page, minimo: number): Promise<{ href: string; n: number }> {
  await page.goto("/buscar", { waitUntil: "domcontentloaded" });
  const links = page.locator('a[href^="/imoveis/"]');
  await expect(links.first()).toBeVisible({ timeout: 30_000 });
  const hrefs = [...new Set(await links.evaluateAll((as) => as.map((a) => a.getAttribute("href")!)))];
  for (const href of hrefs) {
    await page.goto(href, { waitUntil: "domcontentloaded" });
    const g = page.getByTestId("galeria-celular");
    await expect(g).toBeAttached({ timeout: 30_000 });
    const n = await g.locator("[data-foto-estado]").count();
    if (n >= minimo) return { href, n };
  }
  throw new Error(`nenhum anúncio com ${minimo}+ fotos na busca`);
}

test.describe("T2276 — E1339: a galeria do celular carrega adiante @E1339 @ao-vivo-seguro", () => {
  test("390 px: deslizar foto a foto nunca chega a um quadro em branco", async ({ browser }) => {
    test.setTimeout(180_000);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: { cookies: [], origins: [] }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.route("**/*", async (route) => {
      if (route.request().resourceType() === "image") await new Promise((r) => setTimeout(r, 800));
      await route.continue();
    });
    const { n } = await anuncioComFotos(page, 4);
    const g = page.getByTestId("galeria-celular");
    const quadros = g.locator("[data-foto-estado]");
    await expect(quadros.first()).toHaveAttribute("data-foto-estado", "pronta", { timeout: 20_000 });
    const loading = await g.locator("img").evaluateAll((es) => es.map((e) => e.getAttribute("loading")));
    expect(loading.slice(0, 3), "a capa e as duas seguintes já pedidas").toEqual(["eager", "eager", "eager"]);
    if (n > 3) expect(loading[3], "a 4.ª ainda espera").toBe("lazy");
    await page.waitForTimeout(3000);
    const scroller = g.locator("div.snap-x");
    const brancos: number[] = [];
    for (let i = 1; i < n; i++) {
      await scroller.evaluate((el, i) => el.scrollTo({ left: i * el.clientWidth, behavior: "instant" as ScrollBehavior }), i);
      await page.waitForTimeout(60);
      if ((await quadros.nth(i).getAttribute("data-foto-estado")) !== "pronta") brancos.push(i + 1);
      await page.waitForTimeout(1500);
    }
    expect(brancos, "fotos em branco ao chegar").toEqual([]);
    await ctx.close();
  });

  test("1280 px: o carrossel escondido não pede fotos adiante", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, storageState: { cookies: [], origins: [] } });
    test.setTimeout(120_000);
    const page = await ctx.newPage();
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    const a = page.locator('a[href^="/imoveis/"]').first();
    await expect(a).toBeVisible({ timeout: 30_000 });
    await page.goto((await a.getAttribute("href"))!, { waitUntil: "load" });
    await page.waitForTimeout(2000);
    const loading = await page.getByTestId("galeria-celular").locator("img").evaluateAll((es) => es.map((e) => e.getAttribute("loading")));
    expect(loading.slice(1).every((x) => x === "lazy"), loading.join(" ")).toBe(true);
    await ctx.close();
  });
});
