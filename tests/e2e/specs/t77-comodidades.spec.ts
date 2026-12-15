import { test, expect } from "@playwright/test";
import { abrirAbreFecha, fecharAbreFecha } from "../fixtures/abre-fecha";

/** T77 — Clareza UX3 (ordem ae570e76): as principais + "Ver tudo o que tem" com a lista completa agrupada (E1454 fatia 2: ali mesmo). */
for (const largura of [390, 1280]) {
  test.describe(`T77 — comodidades a ${largura}px`, () => {
    test.use({ viewport: { width: largura, height: 900 } });

    test("mostra no máximo 6 e 'Ver tudo o que tem' abre a lista completa ali mesmo", async ({ page }) => {
      await page.goto("/imoveis/ube-001", { waitUntil: "networkidle" });
      const bloco = page.getByTestId("comodidades");
      await expect(bloco).toBeVisible();
      // E744 (asserção alterada, tabela da Fable #3832): o "no máximo 5" (`:scope > ul > li`) passava vazio.
      // Asserções alteradas (E1454 fatia 2, 12/12): o mockup aprovado mostra as principais (LIMITE_PRINCIPAIS = 6) também
      // com o "Não tem" ao lado, e "Ver tudo o que tem" abre a lista completa, agrupada por categoria, ALI MESMO (acabou a
      // folha): nenhuma janela, e um segundo toque fecha.
      const ver = page.getByTestId("comodidades-ver-todas");
      // ube-001 tem 16 comodidades do imóvel: o botão é obrigatório (sem ele o teste não pode passar em branco).
      await expect(ver).toBeVisible();
      await expect(ver).toContainText("Ver tudo o que tem");
      const itensTem = await bloco.getByTestId("comodidades-principais").locator("li").count();
      expect(itensTem).toBeGreaterThan(0);
      expect(itensTem).toBeLessThanOrEqual(6);
      const lista = page.getByTestId("comodidades-lista-completa");
      await expect(lista).toBeHidden();
      await abrirAbreFecha(ver);
      await expect(lista.getByTestId("comodidades-categoria").first()).toBeVisible();
      expect(await lista.getByTestId("comodidade-item").count()).toBeGreaterThan(itensTem);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await fecharAbreFecha(ver);
      await expect(lista).toBeHidden();
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    });
  });
}
