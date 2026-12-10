import { test, expect, type Page, type APIRequestContext } from "@playwright/test";

/**
 * Asserção alterada (E1358, 07/12): a caixa "Comparar" saiu do cartão da /buscar; a seleção agora se faz na página do
 * anúncio (CompararNoAnuncio, guardada no aparelho). A busca fica em cache por 60 s e pode listar anúncio que outro spec
 * já apagou (o /imoveis/<id> dá 404): devolve os links da busca cujo anúncio ainda abre.
 */
async function anunciosQueAbrem(page: Page, request: APIRequestContext, maximo = 4): Promise<string[]> {
  await page.goto("/buscar", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("card-resultado").first()).toBeVisible();
  const hrefs = await page
    .getByTestId("card-resultado")
    .evaluateAll((cs) => cs.map((c) => c.querySelector('a[href^="/imoveis/"]')?.getAttribute("href") ?? "").filter(Boolean));
  const abertos: string[] = [];
  // Para ao achar o que o teste usa (no máximo 4): conferir a busca inteira estourava os 45 s do teste no lab.
  for (const href of hrefs) {
    if (abertos.length >= maximo) break;
    if ((await request.get(href)).status() === 200) abertos.push(href);
  }
  return abertos;
}

/** Abre o anúncio e toca em "Adicionar à comparação" (a seleção sai do aparelho: vale a da página anterior). */
async function marcarNoAnuncio(page: Page, href: string) {
  await page.goto(href, { waitUntil: "domcontentloaded" });
  const marcar = page.getByTestId("comparar-anuncio-marcar");
  await expect(marcar).toBeVisible();
  await marcar.click();
  return marcar;
}

/**
 * T100 — Comparar imóveis lado a lado (ordem fdd61de0). Público/anônimo.
 * Asserção alterada (E1358, 07/12): marca 2 anúncios (na página de cada um) → "Comparar (2)" → tabela com os valores;
 * 4º imóvel mostra aviso; a seleção vive na URL (?comparar=) e a tabela não passa de 390 px de largura da página.
 */
test.describe("T100 — Comparar imóveis", () => {
  test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 390, height: 844 } });

  test("marcar 2 → comparar → ver os valores; 4º dá aviso", async ({ page, request }) => {
    const ok = await anunciosQueAbrem(page, request);
    test.skip(ok.length < 2, "menos de 2 imóveis que abrem na busca do ambiente");
    // Asserção alterada (E1389, 10/12): a caixa "Comparar" voltou a cada cartão da busca (o comportamento na busca é da
    // T844); aqui segue a entrada pela página do anúncio, que partilha a mesma seleção. Sem nada marcado, sem faixa.
    await expect(page.getByTestId("card-resultado").first().getByTestId("marcar-comparar")).toBeVisible();
    await expect(page.getByTestId("barra-comparar")).toHaveCount(0);

    const m1 = await marcarNoAnuncio(page, ok[0]);
    await expect(m1).toHaveAttribute("aria-pressed", "true");
    // Com 1 só, ainda não há o que comparar.
    await expect(page.getByTestId("comparar-anuncio-abrir")).toHaveCount(0);
    await marcarNoAnuncio(page, ok[1]);
    await expect(page.getByTestId("comparar-anuncio-abrir")).toContainText("Comparar (2)");

    if (ok.length >= 4) {
      await marcarNoAnuncio(page, ok[2]);
      const m4 = await marcarNoAnuncio(page, ok[3]);
      await expect(page.getByTestId("comparar-anuncio-aviso")).toContainText("até 3 imóveis");
      await expect(m4).toHaveAttribute("aria-pressed", "false");
      // Tira o 3º (na página dele) para seguir com 2.
      const m3 = await marcarNoAnuncio(page, ok[2]);
      await expect(m3).toHaveAttribute("aria-pressed", "false");
    }

    await page.getByTestId("comparar-anuncio-abrir").click();
    await expect(page).toHaveURL(/\/comparar\?comparar=[\w-]+,[\w-]+/);
    const tabela = page.getByTestId("comparar-tabela");
    await expect(tabela).toBeVisible();
    await expect(page.getByTestId("comparar-coluna")).toHaveCount(2);
    for (const l of ["Total por mês (com contas)", "Aluguel (só o valor mensal)", "Quartos", "Banheiros", "Área (m²)", "Aceita pets", "Avaliação"]) {
      await expect(tabela.getByRole("rowheader", { name: l })).toBeVisible();
    }
    await expect(tabela.locator('[data-linha="mensal"] td').first()).toContainText(/R\$|—/);
    // sem dado pessoal nem coordenada exata
    await expect(page.locator("body")).not.toContainText(/-?\d{1,2}\.\d{5,}/);
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(sobra).toBeLessThanOrEqual(0); // a rolagem fica dentro da tabela, não na página
    await page.screenshot({ path: "tests/laboratorio/saida/t100-comparar-390.png", fullPage: true });
  });

  test("a 1280 px a tabela cabe inteira, sem rolagem lateral", async ({ page, request }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const ok = await anunciosQueAbrem(page, request, 2);
    test.skip(ok.length < 2, "menos de 2 imóveis que abrem na busca do ambiente");
    // Asserção alterada (E1358, 07/12): marca nos anúncios (a caixa saiu do cartão da busca).
    await marcarNoAnuncio(page, ok[0]);
    await marcarNoAnuncio(page, ok[1]);
    await page.getByTestId("comparar-anuncio-abrir").click();
    const tabela = page.getByTestId("comparar-tabela");
    await expect(tabela).toBeVisible();
    await expect(page.getByTestId("comparar-coluna")).toHaveCount(2);
    const { pagina, tab } = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="comparar-tabela"]') as HTMLElement;
      return { pagina: document.documentElement.scrollWidth - window.innerWidth, tab: el.scrollWidth - el.clientWidth };
    });
    expect(pagina).toBeLessThanOrEqual(0);
    expect(tab).toBeLessThanOrEqual(1); // desktop: nada escondido dentro da tabela
    await page.screenshot({ path: "tests/laboratorio/saida/t100-comparar-1280.png", fullPage: true });
  });

  test("sem seleção válida mostra orientação, nunca quebra", async ({ page }) => {
    await page.goto("/comparar?comparar=lixo,<script>", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("comparar-vazio")).toContainText("Escolha de 2 a 3 imóveis");
  });
});
