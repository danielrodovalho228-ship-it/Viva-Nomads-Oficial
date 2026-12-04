import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T2240 — PR 4320: a Central → Avaliadores mostra a cidade pela grafia do mapa. A carga fixa do laboratório grava
  "Uberlandia" (como a produção); no ecrã tem de sair "Uberlândia" em todos os pontos: tabela limpa, histórico de preços,
  títulos de cidade (condições e rodízio). Fecho da Pista 3 (sombra local da função; quinto ponto, o rodízio).
*/
test.describe("T2240 — Central: 'Uberlandia' gravado sai 'Uberlândia' no ecrã", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.use({ storageState: authFile("admin") });
  test.setTimeout(90_000);

  test("tabela limpa, histórico e títulos de cidade com a grafia do mapa; nada de 'Uberlandia' na página", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/admin/avaliadores", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1, name: "Avaliadores" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("precos-limpas")).toContainText("Uberlândia");
    await expect(page.getByTestId("precos-historico").locator("li", { hasText: /^Uberlândia · / }).first()).toBeAttached();
    const rodizio = page.locator('[data-testid="rodizio-cidade"]').filter({ has: page.locator("h3", { hasText: /^Uberl[aâ]ndia$/ }) });
    await expect(rodizio.locator("h3")).toHaveText(["Uberlândia"]);
    for (const h3 of await page.locator('[data-testid="avaliadores-condicoes"] h3').all()) await expect(h3).not.toHaveText("Uberlandia");
    const crus = await page.evaluate(() => (document.querySelector("main")?.textContent ?? document.body.textContent ?? "").match(/\bUberlandia\b/g)?.length ?? 0);
    expect(crus, "nenhum 'Uberlandia' cru no ecrã").toBe(0);
  });
});
