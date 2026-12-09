import { test, expect } from "@playwright/test";

/*
  T845 — E505 (D-S1-17): as miniaturas dos temas da Central de Ajuda saíam borradas (e a de "Segurança e conta" cinza).
  Asserção alterada (E1370, decisão do Daniel de 09/12): os temas trocam a foto pelo desenho da Viva em SVG. A prova
  passa a ser: nenhuma foto nos cartões dos temas e cada um com o seu desenho visível, no tamanho do mockup. 1280 e 390.
*/
for (const largura of [1280, 390] as const) {
  test.describe(`T845 — E505/E1370 (${largura}px)`, () => {
    test.use({ viewport: { width: largura, height: 900 }, deviceScaleFactor: 2 });

    test("cartões dos temas com desenho, sem miniatura de foto", async ({ page }) => {
      await page.goto("/ajuda", { waitUntil: "domcontentloaded" });
      await expect(page.locator('[data-testid^="ajuda-tema-"] img')).toHaveCount(0);
      const desenhos = page.locator('[data-testid^="ajuda-tema-"] svg[data-ilustracao]');
      await expect(desenhos).toHaveCount(4);
      const nomes = await desenhos.evaluateAll((s) => s.map((e) => e.getAttribute("data-ilustracao")));
      expect(nomes).toEqual(["busca", "anunciar", "contrato", "seguranca"]);
      for (const caixa of await desenhos.evaluateAll((s) => s.map((e) => e.getBoundingClientRect()).map((r) => [r.width, r.height]))) {
        expect(caixa).toEqual([96, 72]);
      }
    });
  });
}
