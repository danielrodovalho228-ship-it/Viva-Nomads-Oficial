import { test, expect, type Page } from "@playwright/test";

/**
 * T70 — ordem ca0e7dad: busca do computador em tela dividida (padrão Furnished
 * Finder, identidade Viva Nomads).
 *  1. Largura total: lista ~55–60% com 3 cards por linha; mapa ~40–45% encostado
 *     na borda direita, fixo e na altura visível; filtros numa faixa de uma linha.
 *  2. Um pin de preço por imóvel. Hover no card destaca o pin; hover no pin destaca
 *     (pin + card) e — E442 — abre o cartão do imóvel (o mesmo do clique); com o rato parado, o cartão fica
 *     nesse imóvel mesmo quando o mapa se desloca debaixo dele (E1382).
 *  3. Clique no pin abre o card ancorado no mapa (foto, título, cidade, preço/mês,
 *     quartos/banheiros), sem sair da página; o × fecha.
 *  4. Celular (390 px): layout atual, sem mapa.
 * E82-A: os filtros são a linha única de pílulas (a mesma em toda largura), não mais a faixa da busca compacta.
 */
async function abrir(page: Page, largura: number, altura = 900) {
  await page.setViewportSize({ width: largura, height: altura });
  await page.goto("/buscar", { waitUntil: "networkidle" });
}

/** Ids dos pins que estão na tela e não estão cobertos por outro pin. */
async function pinsLivres(page: Page): Promise<string[]> {
  await expect(page.getByTestId("pin-mapa").first()).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(500);
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-testid="pin-mapa"]'))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return r.width > 0 && !!topo && el.contains(topo);
      })
      .map((el) => el.dataset.id!)
  );
}

test.describe("T70 — busca split-screen no computador", () => {
  // /buscar com mapa no servidor frio do laboratório passa de 45 s (lab 75f265dd: teste 2 estourou).
  test.describe.configure({ timeout: 120_000 });
  test("1. proporções, 3 por linha, mapa fixo na altura da tela e filtros em uma linha", async ({ page }) => {
    await abrir(page, 1440);
    const lista = await page.getByTestId("busca-lista").boundingBox();
    const mapa = await page.getByTestId("busca-mapa").boundingBox();
    expect(lista && mapa).toBeTruthy();
    const pctLista = lista!.width / 1440;
    const pctMapa = mapa!.width / 1440;
    expect(pctLista).toBeGreaterThanOrEqual(0.53);
    expect(pctLista).toBeLessThanOrEqual(0.6);
    expect(pctMapa).toBeGreaterThanOrEqual(0.4);
    expect(pctMapa).toBeLessThanOrEqual(0.45);
    // E659: termina dentro da margem da página (24 px), nunca colado/estourando a borda da janela.
    expect(Math.round(mapa!.x + mapa!.width), "mapa termina na margem direita").toBe(1440 - 24);

    // E82-A: os filtros ficam na linha única de pílulas, sempre à vista sobre a lista.
    const caixa = await page.getByTestId("linha-pilulas").boundingBox();
    expect(caixa!.height, "barra de filtros em uma linha").toBeLessThanOrEqual(64);

    const cards = page.getByTestId("card-resultado");
    expect(await cards.count()).toBeGreaterThanOrEqual(3);
    const tops = await Promise.all([0, 1, 2].map(async (i) => (await cards.nth(i).boundingBox())!.y));
    expect(new Set(tops.map(Math.round)).size, "3 cards na primeira linha").toBe(1);
    const quarto = await cards.nth(3).boundingBox();
    if (quarto) expect(quarto.y).toBeGreaterThan(tops[0]);

    await page.mouse.wheel(0, 1500);
    await page.waitForTimeout(400);
    const depois = await page.getByTestId("busca-mapa").boundingBox();
    expect(Math.round(depois!.y), "mapa fixo logo abaixo do cabeçalho (sem faixa)").toBe(72);
    expect(depois!.height, "mapa na altura visível (tela − cabeçalho)").toBeGreaterThanOrEqual(900 - 80);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    await page.mouse.wheel(0, -3000);
    await page.waitForTimeout(300);
    await page.screenshot({ path: "tests/laboratorio/saida/t70-busca-1440.png" });
  });

  test("2. um pin por imóvel; hover card↔pin destaca; hover no pin abre o cartão (E442)", async ({ page }) => {
    await abrir(page, 1440);
    const cards = page.getByTestId("card-resultado");
    const pins = page.getByTestId("pin-mapa");
    await expect(pins.first()).toBeVisible({ timeout: 15_000 });
    expect(await pins.count()).toBe(await cards.count());
    // Todos os pins dentro do mapa (enquadramento).
    const mapa = (await page.getByTestId("mapa-busca").boundingBox())!;
    for (const b of await pins.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()))) {
      expect(b.left).toBeGreaterThanOrEqual(mapa.x - 1);
      expect(b.right).toBeLessThanOrEqual(mapa.x + mapa.width + 1);
    }

    const id = await cards.first().getAttribute("data-id");
    await cards.first().hover();
    await expect(page.locator(`[data-testid="pin-mapa"][data-id="${id}"]`)).toHaveAttribute("data-ativo", "1");

    // Os pinos livres são medidos SEM realce: com o pino do card em destaque (na frente, camada +1000), a conta
    // apontava um pino que voltava a ficar coberto assim que o mouse saía do card (lab do #953).
    await page.mouse.move(5, 5);
    await expect(page.locator('[data-testid="pin-mapa"][data-ativo="1"]')).toHaveCount(0);
    const livres = await pinsLivres(page);
    expect(livres.length).toBeGreaterThan(0);
    const idPin = livres[livres.length - 1];
    await page.locator(`[data-testid="pin-mapa"][data-id="${idPin}"]`).hover();
    await expect(page.locator(`[data-testid="pin-mapa"][data-id="${idPin}"]`)).toHaveAttribute("data-ativo", "1");
    await expect(page.locator(`[data-testid="card-resultado"][data-id="${idPin}"]`)).toHaveAttribute("data-destaque", "1");
    // E442: o hover no preço abre o cartão do imóvel (antes: só destaque e a etiqueta nativa).
    await expect(page.getByTestId("card-pin-mapa"), "hover no preço abre o cartão").toHaveAttribute("data-id", idPin);
    // E1382: rato parado num pin = o cartão DESSE imóvel, estável. O autoPan do cartão mexe o mapa (e o pin) debaixo do
    // rato parado; antes da cura o cartão fechava e abria o do pin vizinho. Amostra a cada quadro durante 1 s (4× a
    // espera de fechar, 250 ms): o cartão nunca fecha nem troca.
    const vistos = await page.evaluate(async () => {
      const ids = new Set<string>();
      const fim = performance.now() + 1000;
      while (performance.now() < fim) {
        ids.add(document.querySelector('[data-testid="card-pin-mapa"]')?.getAttribute("data-id") ?? "(fechado)");
        await new Promise((r) => requestAnimationFrame(r));
      }
      return [...ids];
    });
    expect(vistos, "E1382: com o rato parado, o cartão fica no mesmo imóvel").toEqual([idPin]);
    // E1023 (decisão do Gerente): com o cartão do imóvel aberto no mapa, o card da lista MANTÉM o destaque — também
    // quando o mouse sai do preço e entra no cartão (antes o destaque vinha só do hover do pin e caía aqui).
    await page.getByTestId("card-pin-mapa").hover();
    await expect(page.getByTestId("card-pin-mapa"), "o cartão segue aberto com o mouse nele").toHaveAttribute("data-id", idPin);
    await expect(page.locator(`[data-testid="card-resultado"][data-id="${idPin}"]`), "E1023: card da lista destacado com o cartão aberto").toHaveAttribute("data-destaque", "1");
  });

  test("3. clique no pin abre o card no mapa, sem sair da página; × fecha", async ({ page }) => {
    await abrir(page, 1440);
    const [id] = await pinsLivres(page);
    expect(id).toBeTruthy();
    const pin = page.locator(`[data-testid="pin-mapa"][data-id="${id}"]`);
    const url = page.url();
    await pin.click();
    const card = page.getByTestId("card-pin-mapa");
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute("data-id", id!);
    await expect(card).toContainText("/mês");
    await expect(card).toContainText(/quartos?/);
    await expect(card).toContainText(/banheiros?/);
    expect(page.url()).toBe(url);
    await expect(page.locator(`[data-testid="card-resultado"][data-id="${id}"]`)).toHaveAttribute("data-destaque", "1");
    await page.screenshot({ path: "tests/laboratorio/saida/t70-card-no-mapa-1440.png" });
    await card.getByRole("button", { name: "Fechar" }).click();
    await expect(card).toHaveCount(0);
    await pin.click();
    await expect(card).toBeVisible();
    await card.locator("a").first().click();
    await expect(page).toHaveURL(new RegExp(`/imoveis/${id}`));
  });

  test("4. celular 390 px: sem mapa, a mesma linha de pílulas", async ({ page }) => {
    await abrir(page, 390, 844);
    // E82-A: sem bloco só do celular — a mesma linha de pílulas; o mapa só abre pela pílula "Mapa".
    await expect(page.getByTestId("linha-pilulas")).toBeVisible();
    await expect(page.getByTestId("busca-mapa")).toBeHidden();
    await expect(page.getByTestId("mapa-busca")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  });

  test("5. 1024 e 1280 px: tela dividida sem rolagem lateral e filtros numa linha", async ({ page }) => {
    for (const largura of [1024, 1280]) {
      await abrir(page, largura);
      await expect(page.getByTestId("busca-mapa")).toBeVisible();
      await expect(page.getByTestId("linha-pilulas")).toBeVisible();
      const caixa = await page.getByTestId("linha-pilulas").boundingBox();
      expect(caixa!.height, `filtros em uma linha a ${largura}px`).toBeLessThanOrEqual(64);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    }
  });
  test("6. privacidade: payload da busca, HTML do anúncio e JSON-LD sem coordenada com mais de 3 casas (ordens 7193d35a, 00552cd1)", async ({ page, request }) => {
    // lat/lng (ou latitude/longitude) com 4+ casas decimais = coordenada exata vazando.
    const exata = /["\\]*(?:lat|lng|latitude|longitude)["\\]*\s*[:=]\s*-?\d+\.\d{4,}/i;
    const api = await request.get("/api/properties");
    expect(api.ok()).toBeTruthy();
    const corpoApi = await api.text();
    expect(corpoApi, "payload /api/properties").not.toMatch(exata);

    const busca = await request.get("/buscar");
    expect(await busca.text(), "HTML da /buscar").not.toMatch(exata);

    await abrir(page, 1440);
    const id = await page.getByTestId("card-resultado").first().getAttribute("data-id");
    expect(id).toBeTruthy();
    const anuncio = await request.get(`/imoveis/${id}`);
    expect(anuncio.ok()).toBeTruthy();
    const html = await anuncio.text();
    expect(html, "HTML do anúncio").not.toMatch(exata);
    expect(html, "JSON-LD sem geo exato").not.toContain("GeoCoordinates");
  });
});
