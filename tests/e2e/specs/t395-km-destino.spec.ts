import { test, expect } from "@playwright/test";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T395 — E79: com destino ativo (desde o E1397, pela URL — dlat/dlng/drot; antes, um local pessoal achado pelo endereço), cada
  cartão mostra a distância (linha reta enquanto não houver rota; minutos só com rota real) e nunca fica preso em
  "calculando…"; a página do imóvel mostra a linha do destino da busca no bloco "Tempo até".
*/
test.describe("T395 — E79: km até o destino no cartão e na página do imóvel", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (OSM simulado).");
  test.describe.configure({ timeout: 120_000 });

  test("local pessoal: km no cartão e na página do imóvel", async ({ page }) => {
    // Separado da entrada (E1397, 11/12 — decisão do Daniel: a tela antiga do destino saiu da busca). O que esta spec
    // prende (km no cartão e na página) não é a entrada; o destino ativo chega agora pela URL, como num link antigo.
    await page.goto(`/buscar?dlat=-18.918&dlng=-48.277&drot=${encodeURIComponent("Hospital do Lab E79")}&modo=carro`, { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/drot=Hospital/);
    const linhas = page.getByTestId("tempo-cartao");
    await expect(linhas.first()).toBeVisible({ timeout: 30_000 });
    // Depois do cálculo, nenhum cartão fica em "calculando…" e todos dizem o que é.
    await expect.poll(async () => (await linhas.allTextContents()).filter((t) => t.includes("calculando")).length, { timeout: 30_000 }).toBe(0);
    for (const t of await linhas.allTextContents()) assert(t);
    await page.screenshot({ path: "tests/laboratorio/saida/t395-1-cartoes.png", fullPage: true });

    await page.locator('[data-testid="busca-lista"] a[href^="/imoveis/"]').first().click();
    const daBusca = page.locator('[data-testid="tempo-ate-linha"][data-busca="1"]');
    await expect(daBusca).toBeVisible({ timeout: 30_000 });
    await expect(daBusca).toContainText(/linha reta|min de|min a pé|min de bicicleta/);
    await expect(daBusca).toContainText("Hospital do Lab E79");
  });
});

function assert(t: string) {
  // Linha reta dita como tal; minutos só quando o laboratório tem rota (rotas-falso).
  expect(t).toMatch(/em linha reta|min /);
}
