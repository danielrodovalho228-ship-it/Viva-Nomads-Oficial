import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";

/*
  T801 — conformidade do cadastro (Passo 9). Era: a prévia fechava com o resumo da disponibilidade (mockup 09, 01/11).
  Cadastro v2, Lote 2 (decisão #8 do Gerente, 11/12): a prévia já não tem a linha "Resumo: …", em nenhum passo. 390 e 1280.
*/
const SAIDA = "tests/laboratorio/saida";
test.use({ storageState: authFile("proprietario") });

for (const largura of [390, 1280] as const) {
  test(`T801 — Passo 9: resumo da disponibilidade na prévia (${largura} px)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    await page.goto("/dashboard/imoveis/novo?etapa=disponibilidade", { waitUntil: "domcontentloaded" });
    // Asserção alterada (cadastro v2 Lote 2, 11/12): decisão #8 do Gerente — a linha "Resumo: …" sai da prévia (não é
    // conteúdo do anúncio). No Passo 9 a prévia está lá e não tem resumo.
    await expect(page.getByTestId("previa-anuncio").first()).toBeAttached({ timeout: 20_000 });
    await expect(page.getByTestId("previa-resumo")).toHaveCount(0);
    for (const previa of await page.getByTestId("previa-anuncio").all()) await expect(previa).not.toContainText("Resumo:");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await page.screenshot({ path: `${SAIDA}/t801-passo9-${largura}.png` });
    await page.goto("/dashboard/imoveis/novo?etapa=preco", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("previa-anuncio").first()).toBeAttached({ timeout: 20_000 });
    await expect(page.getByTestId("previa-resumo")).toHaveCount(0);
  });
}
