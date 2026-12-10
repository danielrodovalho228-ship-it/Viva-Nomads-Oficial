import { test, expect } from "@playwright/test";

/*
  T2358 — E1375 (parte da Code 1): na /para-proprietarios, a linha das carteiras fica NUA e leva ao canal geral de contacto.
  Visitante, 390 e 1280.
    • um parágrafo só com "Carteira a partir de 20 imóveis ou administradora de imóveis: fale com a Viva.", à vista;
    • a frase é a ligação para /ajuda/fale-com-a-viva?categoria=carteira (o chamado da categoria "carteira", #4486), que abre;
    • nenhuma ligação da página leva ao formulário estacionado (/plano-gestor, /precos#carteiras, /api/plano-gestor);
    • sem rolagem lateral.
*/
const FRASE = "Carteira a partir de 20 imóveis ou administradora de imóveis: fale com a Viva.";
const DESTINO = "/ajuda/fale-com-a-viva?categoria=carteira";

test.use({ storageState: { cookies: [], origins: [] } });

for (const largura of [390, 1280] as const) {
  test(`${largura} px — /para-proprietarios: a linha nua das carteiras leva ao canal geral`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    const r = await page.goto("/para-proprietarios", { waitUntil: "domcontentloaded" });
    expect(r?.status()).toBe(200);
    const linha = page.getByTestId("anunciar-carteiras");
    await expect(linha).toBeVisible();
    await expect(linha).toHaveText(FRASE);
    const ligacoes = linha.locator("a");
    await expect(ligacoes).toHaveCount(1);
    await expect(ligacoes).toHaveText(FRASE);
    await expect(ligacoes).toHaveAttribute("href", DESTINO);
    const hrefs = await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
    expect(hrefs.filter((h) => /plano-gestor|precos#carteiras/.test(h)), "nada leva ao formulário estacionado").toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    await linha.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `tests/laboratorio/saida/t2358-carteiras-${largura}.png` });
    await ligacoes.click();
    await expect(page).toHaveURL(new RegExp(`${DESTINO.replace("?", "\\?")}$`));
    await expect(page.locator("h1").first()).toBeVisible();
  });
}
