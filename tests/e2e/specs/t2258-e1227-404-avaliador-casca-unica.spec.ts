import { test, expect } from "@playwright/test";

/*
  T2258 — E1227, PR 4333: o 404 do perfil de avaliador (número que não existe) tem a casca UMA vez — um cabeçalho, um
  rodapé, um <main> e um h1 — com o conteúdo da 404 do site. Fecho da Pista 3: a trava do PR lê o ficheiro, e um
  not-found que devolva o da raiz (casca própria) com os textos num comentário passava. 390 e 1280.
*/
for (const largura of [390, 1280] as const) {
  test(`${largura}px — /avaliadores/<inexistente>: 404 com a casca uma vez só`, async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: { width: largura, height: 900 } });
    const page = await ctx.newPage();
    const r = await page.goto("/avaliadores/ZZZ-999", { waitUntil: "domcontentloaded" });
    expect(r?.status()).toBe(404);
    await expect(page.getByTestId("avaliador-nao-encontrado")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("topo-publico")).toHaveCount(1);
    await expect(page.locator("footer")).toHaveCount(1);
    await expect(page.locator("main")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText("Página não encontrada");
    await ctx.close();
  });
}
