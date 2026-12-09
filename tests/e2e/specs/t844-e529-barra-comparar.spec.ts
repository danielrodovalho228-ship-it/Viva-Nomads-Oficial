import { test, expect } from "@playwright/test";

/*
  T844 — E529 (D15, QA de cliques do morador 02/11; 3ª reprova de 06/11): a barra "Comparar (2)" não flutuava sobre os
  cartões. Asserção alterada (E1358, 07/12): a caixinha e a barra "Comparar" saíram da /buscar; a entrada do comparativo
  mora na página do anúncio, como faixa NORMAL da página (sem sticky/fixed). O que se confere agora, a 1280 e 390:
   • a busca não tem caixinha nem barra de comparar, e em NENHUM ponto da rolagem algo cobre um cartão — todo cartão
     segue clicável, sem rolagem lateral;
   • na página do anúncio, a entrada "Comparar (2)" fica no fluxo (position static), descoberta.
*/
for (const largura of [1280, 390] as const) {
  test.describe(`T844 — E529 (${largura}px)`, () => {
    test.use({ viewport: { width: largura, height: largura === 390 ? 844 : 900 } });

    test("barra encaixada: sem cartão ao lado, nada por baixo no fim, caixinhas clicáveis", async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto("/buscar", { waitUntil: "networkidle" });
      await page.addStyleTag({ content: "html { scroll-behavior: auto !important; }" });
      // Asserção alterada (E1358, 07/12): sem caixinha nem barra de comparar na busca.
      await expect(page.getByTestId("card-resultado").first()).toBeVisible();
      await expect(page.getByTestId("marcar-comparar")).toHaveCount(0);
      await expect(page.getByTestId("barra-comparar")).toHaveCount(0);

      // Asserção alterada (E1358, 07/12): todo cartão segue clicável (o link do anúncio), sem nada por cima.
      const links = page.locator('[data-testid="card-resultado"] [data-testid="cartao-imovel"] > a');
      const n = await links.count();
      expect(n).toBeGreaterThan(0);
      for (let i = 0; i < n; i++) await links.nth(i).click({ trial: true, timeout: 5_000 });
      expect(await page.evaluate((l) => document.documentElement.scrollWidth - l, largura)).toBeLessThanOrEqual(1);

      // A entrada do comparativo, na página do anúncio: faixa normal (static) e descoberta.
      for (const id of ["ube-001", "ube-002"]) {
        await page.goto(`/imoveis/${id}`, { waitUntil: "domcontentloaded" });
        await page.getByTestId("comparar-anuncio-marcar").click();
      }
      const entrada = page.getByTestId("comparar-anuncio");
      await expect(page.getByTestId("comparar-anuncio-abrir")).toContainText("Comparar (2)");
      expect(await entrada.evaluate((e) => getComputedStyle(e).position)).toBe("static");
      const livre = await page.getByTestId("comparar-anuncio-abrir").evaluate((el) => {
        el.scrollIntoView({ block: "center", behavior: "instant" });
        const r = el.getBoundingClientRect();
        const alvo = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !!alvo && el.contains(alvo);
      });
      expect(livre, "Comparar (2) descoberto").toBe(true);
      await entrada.screenshot({ path: `tests/laboratorio/saida/t844-barra-${largura}.png` });
    });
  });
}
