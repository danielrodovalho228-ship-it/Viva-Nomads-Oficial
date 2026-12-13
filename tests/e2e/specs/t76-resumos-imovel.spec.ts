import { test, expect } from "@playwright/test";
import { abrirAbreFecha } from "../fixtures/abre-fecha";

/**
 * T76 — Clareza UX2 (ordem 0cc4b050): resumos na página do imóvel.
 * "Sobre" com Mostrar mais, bloco "Bom saber" (E1454 fatia 2: fechado na frase-resumo, abre ali mesmo) e destaques só com dado.
 */
for (const largura of [390, 1280]) {
  test.describe(`T76 — resumos do imóvel a ${largura}px`, () => {
    test.use({ viewport: { width: largura, height: 900 } });

    // Asserções alteradas (E1351): as linhas do "Bom saber" deixaram de abrir uma janela; ficam abertas na página, com
    // todo o detalhe, sem toque (regra H15).
    // Asserções alteradas (E1454 fatia 1 e 2, 12/12): os temas são caução e pagamento, cancelamento, segurança e
    // manutenção (as regras vivem só em "Regras da estadia"); cada um começa FECHADO na frase-resumo do mockup aprovado,
    // com um botão de abrir e fechar por tema, e abre o detalhe ali mesmo, sem janela.
    test("Bom saber: cada tema fechado na frase-resumo, abre ali mesmo sem janela", async ({ page }) => {
      await page.goto("/imoveis/ube-001", { waitUntil: "networkidle" });
      const bloco = page.getByTestId("bom-saber");
      await expect(bloco).toBeVisible();
      for (const chave of ["caucao", "cancelamento", "seguranca", "manutencao"]) await expect(page.getByTestId(`bom-saber-${chave}`)).toBeVisible();
      await expect(bloco.getByRole("button")).toHaveCount(4);
      const cancel = page.getByTestId("bom-saber-cancelamento");
      await expect(cancel).toContainText("Nada é cobrado antes da assinatura");
      const detalhe = cancel.getByText("Antes da assinatura, nada é cobrado.");
      await expect(detalhe).toBeHidden();
      await abrirAbreFecha(page.getByTestId("bom-saber-cancelamento-botao"));
      await expect(detalhe).toBeVisible();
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
