import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";

/*
  T2485 — ENSAIO da Pista 3 (só nos ramos ens-2490/2491, não vai a PR): #4737, um primário por tela no Passo 1.
  O estado inicial já está na t262. Aqui: depois do "Organizar" do grupo "Importar de outro site", com a revisão aberta,
  quantos [data-cta=primary] ficam visíveis (a mesma contagem da t262). A etiqueta @chave-build é só para o
  laboratorio-chaves a apanhar.
*/
async function primarios(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-cta="primary"]'))
      .filter((el) => {
        const b = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const cabecalhoDoSite = el.closest("header")?.querySelector("a[data-logo]");
        return b.width > 0 && b.height > 0 && cs.visibility !== "hidden" && !cabecalhoDoSite && !el.closest("nav, [role=dialog], [data-folha]");
      })
      .map((el) => (el.textContent ?? "").trim().slice(0, 40)),
  );
}

for (const largura of [390, 1280]) {
  test.describe(`T2485 — #4737 Passo 1 com a revisão do importar aberta (${largura} px) @chave-build`, () => {
    test.use({ storageState: authFile("proprietario"), viewport: { width: largura, height: largura === 390 ? 844 : 900 } });
    test("no máximo 1 primário visível depois do Organizar", async ({ page }) => {
      await page.goto("/dashboard/imoveis/novo?etapa=tipo", { waitUntil: "domcontentloaded" });
      const grupo = page.getByTestId("v2-grupo-importar");
      const continuar = page.getByTestId("rascunho-continuar");
      await expect(grupo.or(continuar)).toBeVisible({ timeout: 30_000 });
      if (await continuar.isVisible()) {
        await continuar.click();
        await page.waitForURL(/draft=/, { timeout: 15_000 });
        await page.goto(`${page.url()}&etapa=tipo`, { waitUntil: "domcontentloaded" });
      }
      await expect(async () => {
        if (!(await grupo.evaluate((d) => (d as HTMLDetailsElement).open))) await grupo.locator(":scope > summary").click({ timeout: 3_000 });
        await expect(page.getByTestId("importar-aviso")).toBeVisible({ timeout: 2_000 });
      }).toPass({ timeout: 20_000 });
      const antes = await primarios(page);
      await page.getByTestId("importar-texto").fill("Apartamento mobiliado no Santa Mônica\n2 quartos, 1 banheiro, 65 m², piscina e academia.");
      await page.getByTestId("importar-organizar").click();
      await expect(page.getByTestId("importar-revisao")).toBeVisible();
      await page.waitForTimeout(400);
      const depois = await primarios(page);
      console.log(`[t2485 ${largura}] antes do Organizar: ${JSON.stringify(antes)} · depois: ${JSON.stringify(depois)}`);
      expect(antes.length, "antes do Organizar").toBeLessThanOrEqual(1);
      expect(depois, "depois do Organizar, com a revisão aberta").toHaveLength(1);
    });
  });
}
