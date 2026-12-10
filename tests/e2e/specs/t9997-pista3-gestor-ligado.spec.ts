import { test, expect } from "@playwright/test";
import { GESTOR_ESTACIONADO, PRECOS_SUSPENSA } from "../fixtures/precos";

/* Pista 3 (ORDEM-DUET-2221, condição 4): com NEXT_PUBLIC_PLANO_GESTOR_PUBLICO=1 (e a /precos visível), nada foi apagado:
   o formulário volta em /precos, a rota aceita e /plano-gestor abre a secção das carteiras. Só no ramo de ensaio. */
test.describe("T9997 — Pista 3: plano gestor com a flag LIGADA", () => {
  test.skip(GESTOR_ESTACIONADO || PRECOS_SUSPENSA, "só com as duas chaves ligadas");
  for (const w of [1280, 390] as const) {
    test(`a ${w} px: formulário em /precos, rota aceita, /plano-gestor abre`, async ({ page, request }) => {
      await page.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      const r = await page.goto("/plano-gestor", { waitUntil: "domcontentloaded" });
      expect(r?.status()).toBeLessThan(400);
      await expect(page).toHaveURL(/\/precos(#carteiras)?$/);
      await page.goto("/precos", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("carteiras-secao")).toBeVisible();
      const botao = page.getByTestId("plano-gestor-botao");
      await expect(botao).toBeVisible();
      await botao.click();
      const form = page.getByTestId("plano-gestor-form");
      await expect(form).toBeVisible();
      await form.getByRole("textbox").nth(0).fill(`Ana Pista3 ${w}`);
      await form.getByRole("textbox").nth(1).fill(`ana.t9997.${w}@lab.vivanomads.test`);
      await form.locator('button[type="submit"]').click();
      await expect(page.getByTestId("plano-gestor-ok")).toBeVisible({ timeout: 15_000 });
      const vazio = await request.post("/api/plano-gestor", { data: {} });
      expect(vazio.status(), "a rota está viva: valida (400), não recusa (404)").toBe(400);
    });
  }
});
