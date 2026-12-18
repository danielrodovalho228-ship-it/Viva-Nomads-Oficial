import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";

/*
  T2492 — E1484 (Daniel, uso real de 14/12): em produção o cabeçalho do painel perdeu o LOGO OFICIAL e mostrava só o
  nome "Viva Nomads" num texto verde solto. A faixa do menu único passou a usar o componente oficial `Logo`, com link para a
  página inicial. LG-1 (18/12): o `Logo` oficial é só o nome «Viva Nomads», com espaço, sem símbolo. Desde o §45 (b) o logótipo
  aparece em todas as larguras; esta spec confere o computador, e a t922 confere o resto.
*/
for (const papel of ["inquilino", "proprietario"] as const) {
  test.describe(`T2492 — E1484 logo oficial na faixa do painel (${papel})`, () => {
    test.use({ storageState: authFile(papel), viewport: { width: 1280, height: 800 } });

    // Asserções alteradas (LG-1, definição guardada do Daniel relayada pelo Gerente a 18/12): o logótipo oficial é SÓ o
    // nome «Viva Nomads», com espaço, sem símbolo. Antes: o texto «VivaNomads» e a imagem vn-mark carregada. Agora, com a
    // mesma força: o texto exato «Viva Nomads» e nenhuma imagem nem desenho dentro do logótipo.
    test("a 1280 px a faixa mostra o logótipo oficial: só o nome Viva Nomads, sem símbolo", async ({ page }) => {
      await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
      const logo = page.getByTestId("mu-faixa").getByTestId("mu-logo");
      await expect(logo).toBeVisible({ timeout: 30_000 });
      await expect(logo).toHaveAttribute("href", "/");
      await expect(logo).toHaveText("Viva Nomads");
      await expect(logo.locator("img, svg"), "sem símbolo").toHaveCount(0);
      await expect(logo).toHaveAttribute("aria-label", /^Viva Nomads/);
    });
  });
}
