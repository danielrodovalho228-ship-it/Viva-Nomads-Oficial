import { test, expect } from "@playwright/test";

/**
 * Ordem e8838fa3 (D10) — /ajuda tem UMA pergunta sobre virar parceiro, que separa empresa que
 * quer moradia (/empresas) de empresa que quer ser parceira (/parceiros). Público, 390 e 1280 px.
 * Rodadas fora do lab completo (teto L-5): 30/10, sobre a main com #1553–#1556, no lab-crítico do #1558 (bloco 67).
 */
for (const largura of [390, 1280]) {
  test.describe(`T158 — Ajuda: virar parceiro (${largura} px)`, () => {
    test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: largura, height: 844 } });

    test("uma pergunta só, com resposta para os dois tipos de empresa", async ({ page }) => {
      // E84: as perguntas moram na página de cada tema (parceiros: "Para proprietários").
      await page.goto("/ajuda/proprietarios", { waitUntil: "domcontentloaded" });
      const perguntas = page.getByRole("button", { name: /virar parceiro/i });
      await expect(perguntas).toHaveCount(1);
      await expect(perguntas).toHaveText("Como posso virar parceiro da Viva?");
      // Clique antes da hidratação não abre a resposta (lab 39456130138): repete até aria-expanded.
      await expect(async () => {
        await perguntas.click();
        await expect(perguntas).toHaveAttribute("aria-expanded", "true", { timeout: 2_000 });
      }).toPass({ timeout: 30_000 });
      const lista = page.getByRole("list").filter({ has: perguntas });
      await expect(lista).toContainText("quer moradia para funcionários: /empresas");
      // Asserção alterada (E1368, decisão do Daniel 09/12; Gerente 09/12): antes "quer ser parceira" e "/parceiros" (serviços);
      // agora a resposta remete à entrada do avaliador e não convida empresas de serviços.
      await expect(lista).toContainText("/parceiros/avaliadores");
      await expect(lista).not.toContainText("quer ser parceira");
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(sobra).toBeLessThanOrEqual(0);
    });

    // ORDEM-DUET-1918 (P3): a regra da caução passou a ser dita pela constante (PR 4347, fecho ORDEM-DUET-1826) —
    // "50% do aluguel da estadia, no máximo 3 vezes o valor mensal", paga direto ao proprietário, à vista, bloco a bloco.
    // A asserção antiga ("Caução de até 3 vezes…" e nada de "50%"/"cada bloco") contradizia o texto aprovado.
    test("caução na Ajuda segue a regra pública (50% da estadia, no máximo 3 vezes o valor mensal, bloco a bloco)", async ({ page }) => {
      await page.goto("/ajuda/contratos", { waitUntil: "domcontentloaded" });
      const pergunta = page.getByRole("button", { name: /Como funciona a caução/i });
      await expect(async () => {
        await pergunta.click();
        await expect(pergunta).toHaveAttribute("aria-expanded", "true", { timeout: 2_000 });
      }).toPass({ timeout: 30_000 });
      const resposta = page.getByText(/^A caução é de /);
      await expect(resposta).toBeVisible();
      await expect(resposta).toHaveText(
        // ASSERÇÃO ALTERADA (ORDEM-DUET-2139): antes "em partes"; a caução lê-se à vista, no início de cada bloco.
        // Asserção alterada (decisão do Daniel de 11/12/2026, varredura pública de 12/12): antes "paga direto ao proprietário, à vista, …".
        "A caução é de 50% do aluguel da estadia, no máximo 3 vezes o valor mensal, paga dentro da Viva, à vista, no início de cada bloco do contrato. A Viva guarda a caução durante toda a estadia e a devolve no fim, depois da conferência de saída, com desconto só do que essa conferência provar.",
      );
      // Nada da regra antiga: nem caução "combinada", nem "antes da entrada", nem "até 3 vezes" sem a base de 50%.
      await expect(page.getByText(/caução (é |são )?combinad|antes da entrada|Caução de até 3 vezes/i)).toHaveCount(0);
    });
  });
}
