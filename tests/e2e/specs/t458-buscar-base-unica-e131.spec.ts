import { test, expect } from "@playwright/test";
import { abrirFolhaFiltros, abrirSecao } from "../fixtures/busca-folha";

/**
 * T458 — E131 (crítico): a /buscar sem filtro mostrava "1 imóvel" e as pílulas contavam 14. Guarda permanente, a 390 e
 * 1280 px: nenhuma contagem de pílula (Tipo, Preço) passa do total da lista sem filtro, e o título bate com a lista.
 */
const SAIDA = "tests/laboratorio/saida";

for (const [largura, altura] of [[390, 844], [1280, 800]] as const) {
  test(`T458 — /buscar: lista e contagens na mesma base, a ${largura}px`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto("/buscar", { waitUntil: "networkidle" });
    const titulo = page.getByTestId("titulo-busca");
    await expect(titulo).toHaveText(/^\d+ imóve(l|is)/, { timeout: 30_000 });
    const total = Number((await titulo.innerText()).match(/\d+/)![0]);
    await expect(page.getByTestId("card-resultado")).toHaveCount(total);
    // Asserção alterada (E1390, 10/12): Tipo e Preço saíram das pílulas para a folha "Filtros" (seções em sanfona, fechadas
    // ao abrir); as opções são os chips faceta-tipo-* e faceta-preco-*, com a mesma contagem no texto.
    await expect(async () => {
      await abrirFolhaFiltros(page);
    }).toPass({ timeout: 60_000 });
    for (const pilula of ["tipo", "preco"]) {
      const corpo = await abrirSecao(page, pilula);
      // A contagem de cada opção vem no texto ("Studio / kitnet · 5").
      // Asserção alterada (E1395, 11/12): o Preço é a barra segmentada do mockup do E1390 — a contagem de cada segmento vem em data-n (a
      // mesma de Quartos), não no texto.
      const ns = await corpo
        .locator(`button[data-testid^="faceta-${pilula}-"]`)
        .evaluateAll((els) => els.map((e) => (e.textContent ?? "").match(/·\s*(\d+)/)?.[1] ?? (e as HTMLElement).dataset.n).filter((x): x is string => !!x).map(Number));
      expect(ns.length, `${pilula}: opções com contagem`).toBeGreaterThan(0);
      for (const n of ns) expect(n, `${pilula}: nenhuma opção conta mais que a lista sem filtro (${total})`).toBeLessThanOrEqual(total);
    }
    // Asserção alterada (E1390, 10/12): as duas seções moram na mesma folha — fecha-se a folha uma vez, no fim.
    await page.keyboard.press("Escape");
    await page.screenshot({ path: `${SAIDA}/t458-buscar-${largura}.png` });
  });
}
