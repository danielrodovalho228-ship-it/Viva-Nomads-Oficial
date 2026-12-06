import { test, expect } from "@playwright/test";

/*
  T1837 — E1294 (exemplos honestos), estado "com imóvel real" (o do laboratório). A 390 e a 1280.
   • Home: com imóvel real publicado, os atalhos NÃO dizem "Contagens dos anúncios de exemplo".
   • /imoveis/ube-003 (exemplo): a saída "Ver imóveis reais" existe e leva a /buscar — no computador a do cartão
     (exemplo-ver-reais), no celular a da barra fixa (barra-ver-reais).
  O estado "sem imóvel real" não existe no laboratório (D1, limite declarado): é provado pelas travas de renderização
  R1–R5 (src/components/property/e1294-exemplos-honestos.render.test.ts).
*/
for (const largura of [390, 1280] as const) {
  test(`T1837 — E1294: com imóvel real, a home não avisa exemplo e o exemplo tem saída (${largura} px)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("atalhos-categoria")).toBeVisible();
    await expect(page.getByTestId("atalhos-aviso-exemplo")).toHaveCount(0);
    await expect(page.getByText("Contagens dos anúncios de exemplo")).toHaveCount(0);

    const r = await page.goto("/imoveis/ube-003", { waitUntil: "domcontentloaded" });
    test.skip(!r || r.status() === 404, "Sem o anúncio de exemplo ube-003 neste ambiente.");
    const saida = largura === 390 ? page.getByTestId("barra-fixa-imovel").getByTestId("barra-ver-reais") : page.getByTestId("exemplo-sem-acoes").getByTestId("exemplo-ver-reais");
    await expect(saida).toBeVisible();
    await expect(saida).toHaveAttribute("href", "/buscar");
  });
}
