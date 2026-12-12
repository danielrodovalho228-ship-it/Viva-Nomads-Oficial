import { test, expect } from "@playwright/test";

/**
 * T65 — ordem cdef67f8: página /empresas.
 * Link no menu, passos, FAQ e texto sem "aluguel" (fora da regra da caução, ORDEM-DUET-1920); sem rolagem lateral a 390 px.
 */
test("/empresas: menu, passos, FAQ e sem rolagem lateral a 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await expect(page.locator("header").getByRole("link", { name: "Empresas", exact: true }).first()).toBeVisible();

  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/empresas");
  await expect(page.getByTestId("empresas-como-funciona")).toBeVisible();
  await expect(page.getByTestId("empresas-faq")).toBeVisible();
  await expect(page.getByText(/recibo mensal da estadia/i).first()).toBeVisible();
  // ORDEM-DUET-1920 (decisão do Gerente): a regra da caução vem da constante aprovada (REGRA_CAUCAO, PR 4347) e diz
  // "aluguel" porque a regra é essa. "aluguel" só é aceite DENTRO dessa regra; fora dela, a página continua sem "alugu".
  const texto = await page.locator("main").innerText();
  // Asserção alterada (decisão do Daniel de 11/12/2026, varredura pública de 12/12): antes "…, paga direto ao proprietário".
  const regra = "Caução de 50% do aluguel da estadia, no máximo 3 vezes o valor mensal, paga dentro da Viva, que a guarda durante a estadia";
  expect(texto).toContain(regra);
  expect(texto.split(regra).join(" ")).not.toMatch(/alugu/i);
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sobra).toBeLessThanOrEqual(1);
});
