import { test, expect } from "@playwright/test";

/*
  T9462 — E1417 (Sugestão A do Daniel, com as correções do coordenador), a 390 e a 1280:
   - o bloco antigo não aparece (taxa, "Descrever o que procuro", "Publicar pedido" da linha, caixa verde);
   - a contagem fica, discreta; com a vitrine só de exemplos, a nota de uma linha vem por cima do primeiro cartão;
   - o cartão do pedido fica no fim da lista e leva ao formulário com a cidade; na busca vazia, vem no topo.
*/
const SAIDA = "tests/laboratorio/saida";

for (const largura of [390, 1280] as const) {
  test.describe(`T9462 — busca sem o bloco (${largura} px)`, () => {
    test.beforeEach(async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    });

    test("1. sem o bloco antigo; contagem discreta; nota dos exemplos por cima do 1º cartão", async ({ page }) => {
      await page.goto("/buscar?local=Uberl%C3%A2ndia", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("card-resultado").first()).toBeVisible({ timeout: 30_000 });
      for (const id of ["complemento-busca", "abrir-descrever", "linha-publicar-pedido"]) await expect(page.getByTestId(id), id).toHaveCount(0);
      await expect(page.getByText("R$ 0 de taxa para você")).toHaveCount(0);
      const contagem = page.getByTestId("titulo-busca");
      await expect(contagem).toHaveText(/^\d+ imóve(l|is) em Uberlândia$/);
      expect(Number.parseFloat(await contagem.evaluate((el) => getComputedStyle(el).fontSize))).toBeLessThanOrEqual(14);
      const nota = page.getByTestId("busca-so-exemplos");
      if (await nota.count()) {
        await expect(nota).toHaveText("Anúncios de exemplo, para você ver como a Viva funciona.");
        // Uma linha, sem caixa (fundo transparente), por cima do primeiro cartão.
        expect(await nota.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
        const n = (await nota.boundingBox())!;
        expect(n.height).toBeLessThanOrEqual(largura === 390 ? 44 : 24);
        const c = (await page.getByTestId("card-resultado").first().boundingBox())!;
        expect(n.y + n.height).toBeLessThanOrEqual(c.y);
      }
      await page.screenshot({ path: `${SAIDA}/t9462-topo-${largura}.png` });
    });

    test("2. o cartão do pedido no fim da lista leva ao formulário com a cidade", async ({ page }) => {
      await page.goto("/buscar?local=Uberl%C3%A2ndia", { waitUntil: "domcontentloaded" });
      const cartao = page.getByTestId("busca-cartao-pedido");
      await expect(cartao).toBeVisible({ timeout: 30_000 });
      await expect(cartao).toContainText("Não achou o que procurava?");
      await expect(cartao).toContainText("Publique seu pedido e avisamos os proprietários com imóveis compatíveis.");
      const ultimo = (await page.getByTestId("card-resultado").last().boundingBox())!;
      const c = (await cartao.boundingBox())!;
      expect(c.y, "depois do último cartão").toBeGreaterThan(ultimo.y + ultimo.height);
      const ir = page.getByTestId("busca-cartao-pedido-ir");
      await expect
        .poll(async () => new URLSearchParams(((await ir.getAttribute("href")) ?? "").split("?")[1] ?? "").get("cidade"), { timeout: 15_000 })
        .toBe("Uberlândia");
      await cartao.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${SAIDA}/t9462-cartao-${largura}.png` });
      await ir.click();
      await expect(page).toHaveURL(/\/pedidos\/novo\?.*cidade=Uberl/);
    });

    test("3. busca vazia: o cartão do pedido vem no topo, antes do aviso", async ({ page }) => {
      await page.goto("/buscar?local=Cidade%20Inexistente%20XYZ", { waitUntil: "domcontentloaded" });
      const vazia = page.getByTestId("busca-vazia");
      await expect(vazia).toBeVisible({ timeout: 30_000 });
      const cartao = page.getByTestId("busca-vazia-cartao-pedido");
      await expect(cartao).toBeVisible();
      expect((await cartao.boundingBox())!.y).toBeLessThan((await vazia.boundingBox())!.y);
      await expect(page.getByTestId("busca-vazia-pedido")).toHaveAttribute("href", /\/pedidos\/novo/);
      await page.screenshot({ path: `${SAIDA}/t9462-vazia-${largura}.png` });
    });
  });
}
