import { test, expect } from "@playwright/test";
import { abrirAbreFecha } from "../fixtures/abre-fecha";

/*
  T563 — E191: no ube-006, a lista "Tem" do anúncio tem os mesmos itens do diálogo de comodidades ("Ver todas as N"),
  incluindo "Vaga de garagem" (antes: 6 no resumo × 7 no diálogo).
*/
const SAIDA = "tests/laboratorio/saida";

for (const largura of [390, 1280] as const) {
  // Asserções alteradas (E1454 fatia 2, 12/12): o mockup aprovado põe "Ver tudo o que tem" também com o "Não tem" ao
  // lado. As 6 principais ficam à vista e a lista completa (a mesma do antigo diálogo, agrupada) abre ali mesmo; a
  // "Vaga de garagem" (a 7ª, a do E191) continua a não sumir: está na lista completa.
  test(`T563 — ${largura} px: 'Tem' com 'Ver tudo o que tem' (ube-006)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    await page.goto("/imoveis/ube-006", { waitUntil: "networkidle" });
    const tem = page.getByTestId("comodidades-tem");
    await tem.scrollIntoViewIfNeeded();
    await expect(tem.getByRole("heading", { name: "Tem" })).toBeVisible();
    await expect(tem.getByTestId("comodidades-principais").getByTestId("comodidade-item")).toHaveCount(6);
    await page.screenshot({ path: `${SAIDA}/t563-tem-${largura}.png` });
    const ver = page.getByTestId("comodidades-ver-todas");
    await expect(ver).toContainText("Ver tudo o que tem");
    await abrirAbreFecha(ver);
    const lista = page.getByTestId("comodidades-lista-completa");
    await expect(lista).toBeVisible();
    const naLista = (await lista.getByTestId("comodidade-item").allInnerTexts()).map((t) => t.trim());
    expect(naLista).toContain("Vaga de garagem");
    expect(naLista).toHaveLength(7);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
}
