import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";

/*
  Central de Ferramentas (ampliação da ordem 9f3085d8): três grupos (4 + 4 + 4 ferramentas
  desde o E1467, que pôs "Ganhos" em Análise & cálculo; o E495 tinha tirado de lá "Recibos e notas", cuja porta única é
  Contratos), foto do grupo carregada, cards da mesma altura em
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
  // Asserção alterada (Pista 4, ronda 7 do #4662, propagada à F5): as entradas são as linhas compactas do mockup — ícone
  // num quadrado verde-claro, título, descrição e "›", 2 colunas no computador e 1 no celular, cada linha com a altura do
  // seu texto e sem fotografia de banco a abrir o grupo (nem Para operar em 4 colunas).
  test(`Ferramentas: 4 grupos (7+5+4+4) em linhas compactas, sem foto — ${largura}px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura > 500 ? 900 : 844 });
    await page.goto("/dashboard/ferramentas", { waitUntil: "domcontentloaded" });
    const grupos = page.getByTestId("ferramentas-grupo");
    await expect(grupos).toHaveCount(4);
    // Asserção alterada (E1472, ponto 1): os Ganhos das ferramentas na URL própria.
    await expect(grupos.nth(3).locator('a[href="/dashboard/ferramentas/ganhos"]')).toBeVisible();
    await expect(page.locator("main img")).toHaveCount(0);
    for (let i = 0; i < 4; i++) {
      const cards = grupos.nth(i).getByTestId("ferramenta-card");
      await expect(cards).toHaveCount(CARDS_POR_GRUPO[i]);
      const cols = await cards.first().evaluate((el) => getComputedStyle(el.parentElement!).gridTemplateColumns.split(" ").length);
      expect(cols).toBe(largura > 500 ? 2 : 1);
      // Linha compacta: a altura é a do texto. A 390 px a descrição mais longa (a do Simulador, 4 linhas também no mockup)
      // dá ~139 px; o cartão com foto de antes passava de 160 px.
      const alturas = await cards.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
      expect(Math.max(...alturas), `grupo ${i}: alturas ${alturas}`).toBeLessThanOrEqual(150);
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
    // PROP-1 (#1337): no computador o dono não tem barra lateral. E1427: a casca é a faixa do menu único (mu-faixa).
    await expect(page.locator('aside nav:visible, [data-testid="mu-faixa"]:visible').first(), href).toBeVisible();
    // E1472 (2)(3)(4): o Voltar real para Todas as ferramentas, acima do título; o título é o nome do cartão; o topo
    // acende o Início e nenhuma subaba de outra área aparece.
    await expect(page.getByTestId("voltar-ferramentas"), href).toHaveAttribute("href", "/dashboard/ferramentas");
    await expect(page.locator('[data-testid^="subabas-"]'), href).toHaveCount(0);
  }
});
