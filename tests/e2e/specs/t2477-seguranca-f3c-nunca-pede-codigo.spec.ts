import { test, expect } from "@playwright/test";
import { NO_LABORATORIO } from "../fixtures/laboratorio";
import { NUNCA_PEDIMOS, PARA_QUE_SERVE, SE_PEDIRAM, TITULO_NUNCA_PEDE_CODIGO } from "../../../src/lib/seguranca/nunca-pede-codigo";

/*
  T2477 — Segurança F3c: a página "A Viva nunca pede o seu código" (/seguranca/codigo), pública, com as três listas e o
  Fale com a Viva; Sua segurança e a Central de ajuda levam até ela. Unitários: src/lib/seguranca/nunca-pede-codigo.test.ts.
*/
test.describe("T2477 — Segurança F3c: A Viva nunca pede o seu código", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.use({ storageState: { cookies: [], origins: [] }, actionTimeout: 15_000, navigationTimeout: 30_000 });

  test("a página, sem entrar: título, as três listas e o Fale com a Viva", async ({ page }) => {
    await page.goto("/seguranca/codigo");
    await expect(page.getByRole("heading", { level: 1, name: TITULO_NUNCA_PEDE_CODIGO })).toBeVisible();
    await expect(page.getByTestId("codigo-serve").getByRole("listitem")).toHaveCount(PARA_QUE_SERVE.length);
    await expect(page.getByTestId("codigo-nunca").getByRole("listitem")).toHaveCount(NUNCA_PEDIMOS.length);
    await expect(page.getByTestId("codigo-se-pediram").getByRole("listitem")).toHaveCount(SE_PEDIRAM.length);
    await expect(page.getByTestId("codigo-fale-com-a-viva")).toHaveAttribute("href", "/ajuda/fale-com-a-viva?novo=1");
  });

  test("os caminhos: Sua segurança e a Central de ajuda levam à página", async ({ page }) => {
    await page.goto("/seguranca");
    await page.getByTestId("seguranca-nunca-pede-codigo").click();
    await expect(page).toHaveURL(/\/seguranca\/codigo$/);
    await page.goto("/ajuda/seguranca");
    const perguntas = page.getByTestId("ajuda-perguntas");
    await perguntas.getByRole("button", { name: "Esqueci minha senha" }).click();
    await expect(page.getByTestId("faq-link-senha")).toHaveAttribute("href", "/seguranca/codigo");
  });
});
