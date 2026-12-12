import { test, expect } from "@playwright/test";

/**
 * T1591 — GUARDA DO E752 (#3579, merge na main em 09/11): no anúncio, a Caução mostra o VALOR do 1º bloco ("Caução do 1º bloco
 * (N meses)" + "R$ …", pela regra do contrato: 50% do bloco, no máximo 3 vezes o valor mensal) e o texto público diz que ela é
 * "paga direto ao proprietário" e que "a Viva não recebe nem segura esse dinheiro" — sem a antiga promessa de "poupança" na linha da Caução.
 * Anúncio de exemplo da casa (ube-001), sem login nem banco, a 390 e 1280 px, sem rolagem lateral. O texto é lido no DOM
 * (vale com o cartão aberto ou em folha).
 * Asserções alteradas pela ORDEM-DUET-2165: a nota "direto ao proprietário" passou da linha da Caução para a linha do topo do
 * cartão (regra final do I3, #4420); a linha da Caução diz a regra "paga à vista, no início de cada bloco" (#4452).
 */
for (const largura of [390, 1280]) {
  test.describe(`T1591 — E752: Caução com o valor do 1º bloco e o texto público novo (${largura}px)`, () => {
    test.use({ viewport: { width: largura, height: 900 } });

    test("ube-001: rótulo com o bloco, valor em reais, nota 'direto ao proprietário', sem 'poupança'", async ({ page }) => {
      await page.goto("/imoveis/ube-001", { waitUntil: "domcontentloaded" });
      await expect(page.locator("h1").first()).toBeVisible();
      const caucao = page.getByTestId("taxas-itemizadas").locator('[data-taxa="caucao"]').first();
      await expect(caucao).toBeAttached();
      await expect(caucao).toContainText(/Caução do 1º bloco \(\d+ (mês|meses)\)/);
      await expect(caucao).toContainText(/R\$\s?[\d.]+/);
      // ASSERÇÃO ALTERADA (ORDEM-DUET-2165, alinhamento à regra final do I3 — #4420, ORDEM-DUET-2004 — e ao #4452,
      // ORDEM-DUET-2139): antes a linha da Caução trazia "Paga direto ao proprietário" e "A Viva não recebe nem segura esse
      // dinheiro". Agora a linha da Caução traz a regra (paga à vista, no início de cada bloco; devolvida no fim) e o
      // "direto ao proprietário" mora na linha do topo do cartão, que vale para todo o dinheiro do anúncio. As duas
      // promessas continuam cobradas, cada uma onde a tela as mostra; e o "em partes" do #4452 não volta.
      // Asserções alteradas (decisão do Daniel de 11/12/2026, varredura pública de 12/12): paga à vista dentro da Viva, guardada e devolvida depois da conferência de saída.
      await expect(caucao).toContainText("paga à vista dentro da Viva, no início de cada bloco");
      await expect(caucao).toContainText("A Viva guarda a caução durante toda a estadia e a devolve no fim, depois da conferência de saída, com desconto só do que essa conferência provar.");
      expect(await caucao.innerText()).not.toMatch(/em partes/i);
      // Asserção alterada (decisão do Daniel de 11/12/2026, varredura pública de 12/12): a linha fala só do valor mensal.
      await expect(page.getByTestId("cartao-nao-segura").first()).toHaveText("A Viva não recebe o valor mensal: ele vai direto ao proprietário.");
      // O texto antigo ("depositada em poupança") não volta na linha da Caução.
      expect(await caucao.innerText()).not.toMatch(/poupan[çc]a/i);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  });
}
