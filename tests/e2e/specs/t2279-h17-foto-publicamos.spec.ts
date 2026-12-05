import { test, expect } from "@playwright/test";

/*
  T2279 — H17, mordida da Pista 3 (05/12): em /para-proprietarios, a foto do "Publicamos para você" NÃO se renderiza no
  celular (antes estava escondida com tamanho zero, nunca carregava e a t112 acusava "não carregou"); no computador, carrega.
*/
test.use({ storageState: { cookies: [], origins: [] } });

test("390 px: a faixa do Publicamos não tem foto nenhuma (nenhum <img>)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/para-proprietarios", { waitUntil: "networkidle" });
  const faixa = page.getByTestId("proprietarios-publicamos");
  await expect(faixa).toBeVisible();
  await expect(faixa.locator("img")).toHaveCount(0);
  await expect(page.getByTestId("proprietarios-publicamos-foto")).toHaveAttribute("data-foto-desenhada", "nao");
});

test("1280 px: a foto do Publicamos é desenhada e carrega", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/para-proprietarios", { waitUntil: "networkidle" });
  const foto = page.getByTestId("proprietarios-publicamos-foto");
  await expect(foto).toHaveAttribute("data-foto-desenhada", "sim");
  const img = foto.locator("img");
  await expect(img).toHaveCount(1);
  await img.scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), { timeout: 15_000 }).toBe(true);
});
