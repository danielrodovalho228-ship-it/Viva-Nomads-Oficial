import { test, expect } from "@playwright/test";
// E1368 (i): as páginas de serviços seguem a flag; o laboratório constrói com ela ligada (laboratorio.yml, lab-critico.yml).
const SERVICOS = process.env.NEXT_PUBLIC_PARCEIROS_SERVICOS_PUBLICO === "on";

/*
  T1602 — E791: /parceiros diz o prazo de resposta ao pedido de parceria — 7 dias, o mesmo de /empresas (E770; decisão da
  vigia de 12/11). Visitante, 390 e 1280.
*/
for (const w of [390, 1280] as const) {
  test(`${w}: /parceiros mostra 'em até 7 dias' no passo da conferência e no Seja parceiro`, async ({ page }) => {
    test.skip(!SERVICOS, "E1368: versão de serviços escondida por flag (NEXT_PUBLIC_PARCEIROS_SERVICOS_PUBLICO≠on); o estado escondido é da t2352");
    await page.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
    await page.goto("/parceiros", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("parceiros-prazo-resposta")).toHaveText("A Viva responde por e-mail em até 7 dias.");
    await expect(page.getByText(/Identidade e CNPJ; para fotografia, também o portfólio\. A Viva responde por e-mail em até 7 dias\./)).toBeVisible();
    await expect(page.locator("main")).not.toContainText("1 dia útil");
  });
}
