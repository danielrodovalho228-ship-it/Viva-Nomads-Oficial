import { test, expect } from "@playwright/test";

/*
  T9606 — auditoria pública 03 (16/12), textos fechados pelo coordenador:
  A15: a faixa da home diz "O documento de cada imóvel é conferido pela Viva antes de o anúncio ir ao ar." e não mais
       "Verificações do anunciante à vista em cada anúncio".
  A17: no anúncio de exemplo (ube-001), o texto acima do calendário é o do exemplo; o convite de anúncio real não aparece.
  A23: a seção 5 dos Termos diz que hoje a garantia disponível é a caução; a data é a da versão nova.
  390 e 1280.
*/
for (const largura of [390, 1280] as const) {
  test(`T9606 — A15, A17 e A23 nas telas (${largura} px)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });

    await page.goto("/", { waitUntil: "domcontentloaded" });
    const faixa = page.getByTestId("faixa-confianca");
    await expect(faixa).toContainText("O documento de cada imóvel é conferido pela Viva antes de o anúncio ir ao ar.");
    await expect(faixa).not.toContainText("Verificações do anunciante");

    await page.goto("/imoveis/ube-001", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("calendario-convite-exemplo")).toHaveText(
      "Este é um anúncio de exemplo. Num anúncio real, você escolhe o período aqui e envia o pedido ao proprietário."
    );
    await expect(page.getByTestId("calendario-convite")).toHaveCount(0);

    await page.goto("/termos", { waitUntil: "domcontentloaded" });
    await expect(page.getByText("Última atualização: 16 de dezembro de 2026")).toBeVisible();
    await expect(page.locator("section, div").filter({ has: page.getByRole("heading", { name: "5. Garantia locatícia" }) }).last()).toContainText(
      "Por enquanto, a garantia disponível na Viva é a caução. O seguro-fiança passa a estar disponível quando a cotação com parceiros estiver ativa."
    );
  });
}
