import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";

/*
  Central de Ferramentas (ampliação da ordem 9f3085d8): três grupos (4 + 4 + 4 ferramentas
  desde o E1467, que pôs "Ganhos" em Análise & cálculo; o E495 tinha tirado de lá "Recibos e notas", cuja porta única é
  Contratos), foto do grupo carregada, cards da mesma altura em
  grade 2×2 (desktop) / 1 coluna (celular), e todo card com link abre uma tela
  real do painel (sem 404 e dentro da casca). Desktop 1440 e mobile 390.
*/
test.use({ storageState: authFile("proprietario") });

// E495: Análise & cálculo ficou com 3; Fechamento & documentos e Proteção & garantias seguem com 4.
// Asserção alterada (E1467, #4640, já na main: o cartão "Ganhos" entrou em Análise & cálculo e a grade voltou a 2×2; a
// main não varreu esta spec, que o lab-critico do #4618 corre): 3 + 4 + 4 passa a 4 + 4 + 4, a mesma conta exata por grupo.
const CARDS_POR_GRUPO = [4, 4, 4];

for (const largura of [1440, 390]) {
  test(`Ferramentas: 3 grupos (4+4+4) cards uniformes com foto — ${largura}px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura > 500 ? 900 : 844 });
    await page.goto("/dashboard/ferramentas", { waitUntil: "domcontentloaded" });
    const grupos = page.getByTestId("ferramentas-grupo");
    await expect(grupos).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      const g = grupos.nth(i);
      const foto = g.locator("img").first();
      await foto.scrollIntoViewIfNeeded();
      await expect
        .poll(() => foto.evaluate((im: HTMLImageElement) => im.complete && im.naturalWidth > 0), { timeout: 15_000 })
        .toBe(true);
      const cards = g.getByTestId("ferramenta-card");
      await expect(cards).toHaveCount(CARDS_POR_GRUPO[i]);
      const alturas = await cards.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
      const cols = await cards.first().evaluate((el) => getComputedStyle(el.parentElement!).gridTemplateColumns.split(" ").length);
      expect(cols).toBe(largura > 500 ? 2 : 1);
      // Mesma altura só na grade 2×2. Em 1 coluna (celular) cada cartão tem a altura do próprio texto:
      // dv-pacote.test.ts proíbe esticar as linhas ali (auto-rows-fr só a partir de sm).
      if (cols > 1) expect(Math.max(...alturas) - Math.min(...alturas), `grupo ${i}: alturas ${alturas}`).toBeLessThanOrEqual(1);
    }
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(sobra).toBeLessThanOrEqual(1);
  });
}

test("Ferramentas: cada card com link abre uma tela do painel", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/dashboard/ferramentas", { waitUntil: "domcontentloaded" });
  // Asserção alterada (E1467, #4640: o cartão "Ganhos", com link para /dashboard/ganhos): 11 → 12 cartões e 10 → 11 links;
  // continua 1 em estruturação, sem link, e cada link continua a ter de abrir uma tela do painel.
  await expect(page.getByTestId("ferramenta-card")).toHaveCount(12, { timeout: 20_000 });
  const hrefs = await page.locator('a[data-testid="ferramenta-card"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
  expect(hrefs.length).toBe(11); // 12 ferramentas, 1 em estruturação (sem link)
  expect(hrefs).toContain("/dashboard/ganhos");
  for (const href of hrefs) {
    // Âncora na mesma página (ex.: contratos → #conferencia) não gera resposta nova.
    const res = await page.goto(href, { waitUntil: "domcontentloaded" });
    if (res) expect(res.status(), href).toBeLessThan(400);
    expect(new URL(page.url()).pathname, href).toBe(href.split("#")[0]);
    // PROP-1 (#1337): no computador o dono não tem barra lateral. E1427: a casca é a faixa do menu único (mu-faixa).
    await expect(page.locator('aside nav:visible, [data-testid="mu-faixa"]:visible').first(), href).toBeVisible();
  }
});
