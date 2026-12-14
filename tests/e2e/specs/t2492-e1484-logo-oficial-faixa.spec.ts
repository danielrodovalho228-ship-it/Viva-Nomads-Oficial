import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";

/*
  T2492 — E1484 (Daniel, uso real de 14/12): em produção o cabeçalho do painel perdeu o LOGO OFICIAL e mostrava só o
  nome "Viva Nomads" em texto verde. No computador, a faixa do menu único mostra o logo oficial: o símbolo "N" (a imagem
  oficial, carregada) e o nome "VivaNomads", com link para a página inicial. No celular a faixa continua sino · nome da
  tela · foto · ≡ (E1427), sem o logo — isso não muda aqui.
*/
for (const papel of ["inquilino", "proprietario"] as const) {
  test.describe(`T2492 — E1484 logo oficial na faixa do painel (${papel})`, () => {
    test.use({ storageState: authFile(papel), viewport: { width: 1280, height: 800 } });

    test("a 1280 px a faixa mostra o logo oficial: símbolo carregado e nome VivaNomads", async ({ page }) => {
      await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
      const logo = page.getByTestId("mu-faixa").getByTestId("mu-logo");
      await expect(logo).toBeVisible({ timeout: 30_000 });
      await expect(logo).toHaveAttribute("href", "/");
      await expect(logo).toHaveText("VivaNomads");
      const simbolo = logo.locator("img");
      await expect(simbolo).toBeVisible();
      await expect(simbolo).toHaveAttribute("src", /vn-mark/);
      expect(await simbolo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), "o símbolo oficial carregou").toBe(true);
    });
  });
}
