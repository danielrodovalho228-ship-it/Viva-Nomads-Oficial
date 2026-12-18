import { test, expect, type Page } from "@playwright/test";

/*
  T2603 — Nota C do §60 (coordenador, 18/12): /como-funciona#para-moradores é a âncora da seção dos moradores, e a antiga
  /como-funciona#para-inquilinos (links já enviados) continua a funcionar e chega ao MESMO sítio: a mesma altura de
  rolagem, com o título da seção à vista. Página pública, sem sessão. Nasce vermelho na main: #para-moradores não existe
  (a página fica no topo). Capturas da janela a 390 e 1280 em tests/laboratorio/saida.
*/
const SAIDA = "tests/laboratorio/saida";
const TITULO = "Para quem busca um imóvel";

async function pararEm(page: Page, ancora: string): Promise<number> {
  await page.goto(`/como-funciona#${ancora}`, { waitUntil: "load" });
  // A rolagem é suave (scroll-smooth no <html>): espera a altura parar de mudar.
  let antes = -1;
  let agora = await page.evaluate(() => window.scrollY);
  for (let i = 0; i < 40 && agora !== antes; i++) {
    await page.waitForTimeout(150);
    antes = agora;
    agora = await page.evaluate(() => window.scrollY);
  }
  return agora;
}

for (const w of [390, 1280] as const) {
  test(`${w} px — #para-moradores e a antiga #para-inquilinos chegam ao mesmo sítio da seção dos moradores`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();

    const yNova = await pararEm(page, "para-moradores");
    const secao = page.locator("section#para-moradores");
    await expect(secao).toHaveCount(1);
    await expect(secao.getByRole("heading", { name: TITULO })).toBeInViewport();
    expect(yNova, "a âncora nova não rolou até à seção").toBeGreaterThan(100);
    await page.screenshot({ path: `${SAIDA}/t2603-para-moradores-${w}.png` });

    const yAntiga = await pararEm(page, "para-inquilinos");
    // A marca antiga mora dentro da mesma seção (não é outra seção).
    expect(await page.evaluate(() => document.getElementById("para-inquilinos")?.closest("section")?.id ?? null)).toBe("para-moradores");
    await expect(secao.getByRole("heading", { name: TITULO })).toBeInViewport();
    await page.screenshot({ path: `${SAIDA}/t2603-para-inquilinos-${w}.png` });

    // O mesmo sítio: a mesma altura de rolagem (1 px de tolerância para arredondamento).
    expect(Math.abs(yAntiga - yNova), `nova=${yNova} antiga=${yAntiga}`).toBeLessThanOrEqual(1);
    await ctx.close();
  });
}
