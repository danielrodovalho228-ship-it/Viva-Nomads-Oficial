import { test, expect } from "@playwright/test";

/**
 * T76 — Clareza UX2 (ordem 0cc4b050): resumos na página do imóvel.
 * "Sobre" com Mostrar mais, bloco "Bom saber" aberto (E1351) e destaques só com dado.
 */
for (const largura of [390, 1280]) {
  test.describe(`T76 — resumos do imóvel a ${largura}px`, () => {
    test.use({ viewport: { width: largura, height: 900 } });

    // Asserções alteradas (E1351): as linhas do "Bom saber" deixaram de abrir uma janela; ficam abertas na página, com
    // todo o detalhe, sem toque (regra H15).
    test("Bom saber: as linhas ficam abertas, sem janela nem botão", async ({ page }) => {
      await page.goto("/imoveis/ube-001", { waitUntil: "networkidle" });
      const bloco = page.getByTestId("bom-saber");
      await expect(bloco).toBeVisible();
      for (const chave of ["cancelamento", "regras", "seguranca", "manutencao"]) await expect(page.getByTestId(`bom-saber-${chave}`)).toBeVisible();
      await expect(bloco.getByRole("button")).toHaveCount(0);
      await expect(page.getByTestId("bom-saber-cancelamento")).toContainText("Antes da assinatura, nada é cobrado.");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    });

    test("Sobre o imóvel: Mostrar mais (quando longo) abre o texto completo; sem rolagem lateral", async ({ page }) => {
      await page.goto("/imoveis/ube-001", { waitUntil: "networkidle" });
      const sobre = page.getByTestId("sobre-imovel");
      await expect(sobre).toBeVisible();
      // A coluna principal (grid) precisa de min-w-0: sem isso o carrossel de fotos alarga a página.
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
      const mais = sobre.getByRole("button", { name: "Mostrar mais" });
      if (await mais.count()) {
        await mais.click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toHaveCount(0);
      }
      const estoura = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(estoura).toBe(false);
    });

    test("destaques: no máximo 3 e nenhum vazio", async ({ page }) => {
      await page.goto("/imoveis/ube-001", { waitUntil: "networkidle" });
      const itens = page.getByTestId("destaques-imovel").locator("li");
      const n = await itens.count();
      expect(n).toBeLessThanOrEqual(3);
      for (let i = 0; i < n; i++) expect((await itens.nth(i).innerText()).trim().length).toBeGreaterThan(0);
    });
  });
}
