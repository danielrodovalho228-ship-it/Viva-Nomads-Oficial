import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";

/*
  Central de Ferramentas (ampliação da ordem 9f3085d8): três grupos (3 + 4 + 4 ferramentas
  desde o E495, que tirou "Recibos e notas" de Análise & cálculo: a porta única é Contratos), foto do grupo carregada, cards da mesma altura em
  grade 2×2 (desktop) / 1 coluna (celular), e todo card com link abre uma tela
  real do painel (sem 404 e dentro da casca). Desktop 1440 e mobile 390.
  Asserções alteradas (E1471 F1, mockups aprovados em 12/12): dois grupos da fonte única — Para decidir (2) e Para o dia a
  dia (3, com os Ganhos) — e o resto do painel em "Também no seu painel" (8 cartões, 1 em estruturação).
  Asserções alteradas (E1471 F2): Para decidir passa a 4 (entram o Retorno da mobília e os Impostos PF ou PJ).
  Asserções alteradas (E1471 F4): Para o dia a dia passa a 4 (entra o Comparar casas).
  Asserções alteradas (E1471 F5, aditamento de 12/12: mockups unidos com a página viva): quatro grupos com as 20
  ferramentas — Análise e cálculo (7), Fechamento e documentos (5), Proteção e garantias (4, uma em estruturação) e Para
  operar (4, sem foto, quatro colunas no computador). "Também no seu painel" saiu: tudo está nos quatro grupos.
*/
test.use({ storageState: authFile("proprietario") });

// E1471 F5: os quatro grupos da tela 1 unida.
const CARDS_POR_GRUPO = [7, 5, 4, 4];

for (const largura of [1440, 390]) {
  test(`Ferramentas: 4 grupos (7+5+4+4) cards uniformes — ${largura}px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura > 500 ? 900 : 844 });
    await page.goto("/dashboard/ferramentas", { waitUntil: "domcontentloaded" });
    const grupos = page.getByTestId("ferramentas-grupo");
    await expect(grupos).toHaveCount(4);
    // Asserção alterada (E1472, ponto 1): os Ganhos das ferramentas na URL própria.
    await expect(grupos.nth(3).locator('a[href="/dashboard/ferramentas/ganhos"]')).toBeVisible();
    for (let i = 0; i < 4; i++) {
      const g = grupos.nth(i);
      // Para operar (o 4.º) não tem foto: a linha dos quatro cartões.
      if (i < 3) {
        const foto = g.locator("img").first();
        await foto.scrollIntoViewIfNeeded();
        await expect
          .poll(() => foto.evaluate((im: HTMLImageElement) => im.complete && im.naturalWidth > 0), { timeout: 15_000 })
          .toBe(true);
      }
      const cards = g.getByTestId("ferramenta-card");
      await expect(cards).toHaveCount(CARDS_POR_GRUPO[i]);
      const alturas = await cards.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
      const cols = await cards.first().evaluate((el) => getComputedStyle(el.parentElement!).gridTemplateColumns.split(" ").length);
      expect(cols).toBe(largura > 500 ? (i === 3 ? 4 : 2) : 1);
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
  // ASSERÇÃO ALTERADA (E1471 F5): as 20 ferramentas da tela 1 unida (1 em estruturação, sem link).
  await expect(page.getByTestId("ferramenta-card")).toHaveCount(20, { timeout: 20_000 });
  const hrefs = await page.locator('a[data-testid="ferramenta-card"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
  // ASSERÇÃO ALTERADA (E1471 F2): 14 links (os 15 cartões menos o que está em estruturação); a F2 tinha deixado os 12 da F1.
  // ASSERÇÃO ALTERADA (E1471 F4): 15 (entra o Comparar casas).
  // ASSERÇÃO ALTERADA (E1471 F5): 19 (as 20 menos o seguro incêndio, em estruturação).
  // ASSERÇÃO ALTERADA (E1472, ponto 1): 20 — o seguro incêndio ganha a página dele (com o estado em estruturação).
  expect(hrefs.length).toBe(20);
  for (const href of hrefs) {
    // Âncora na mesma página (ex.: contratos → #conferencia) não gera resposta nova.
    const res = await page.goto(href, { waitUntil: "domcontentloaded" });
    if (res) expect(res.status(), href).toBeLessThan(400);
    expect(new URL(page.url()).pathname, href).toBe(href.split("#")[0]);
    // PROP-1 (#1337): no computador o dono não tem barra lateral — a casca é o topo com abas (topo-dono).
    await expect(page.locator('aside nav:visible, [data-testid="topo-dono"]:visible').first(), href).toBeVisible();
    // E1472 (2)(3)(4): o Voltar real para Todas as ferramentas, acima do título; o título é o nome do cartão; o topo
    // acende o Início e nenhuma subaba de outra área aparece.
    await expect(page.getByTestId("voltar-ferramentas"), href).toHaveAttribute("href", "/dashboard/ferramentas");
    await expect(page.locator('[data-testid^="subabas-"]'), href).toHaveCount(0);
  }
});
