import { test, expect, type Page } from "@playwright/test";

/*
  T2342 — F4/F5: o mapa aberto da /buscar contra os mockups busca-mapa-desktop e busca-mapa-mobile (06/12). Visitante.
    1. F4 (1280 px): por padrão lista e mapa lado a lado com a pílula Mapa vazia; a pílula abre o mapa em tela inteira
       (pílula preenchida, lista fora, mapa na largura da página e até o fim da janela, "Voltar à lista" e zoom à vista);
       o pin abre o cartão do seu imóvel; "Voltar à lista" volta ao lado a lado sem remontar o mapa.
    2. F4 (1024 e 1440 px): a tela inteira sem rolagem lateral e com "Voltar à lista" e zoom dentro da janela.
    3. F5 (390 px, toque): a pílula flutuante "Mapa | N imóveis" (E1373) troca a lista pelo mapa em cima e a folha de cartões por baixo; cada pin da vista
       inicial destaca-se e põe o seu imóvel no topo da folha, sem cartão sobre o mapa; "Lista" (≥ 44 px, acima da barra
       de abas) volta à lista.
    4. F5 (768 px): a mesma vista do mapa com a folha, sem rolagem lateral.
*/
const MAPA = ".leaflet-container, .mapboxgl-map";
const ZOOM = ".leaflet-control-zoom, .mapboxgl-ctrl-group";

const semRolagemLateral = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const caixa = (page: Page, seletor: string) =>
  page.evaluate((s) => document.querySelector(s)?.getBoundingClientRect().toJSON() as DOMRect | undefined, seletor);

/** F4/F5: a pílula Mapa ativa é verde (a cor da marca, bg-forest), não a preta das outras pílulas ativas. */
async function pilulaMapaVerde(page: Page) {
  const [cor, verde] = await page.evaluate(() => {
    const sonda = document.createElement("div");
    sonda.className = "bg-forest";
    document.body.appendChild(sonda);
    const v = getComputedStyle(sonda).backgroundColor;
    sonda.remove();
    return [getComputedStyle(document.querySelector('[data-testid="pilula-mapa"]')!).backgroundColor, v];
  });
  expect(cor, "pílula Mapa ativa verde").toBe(verde);
}

async function abrirTelaInteira(page: Page) {
  await page.getByTestId("pilula-mapa").click();
  await expect(page.getByTestId("pilula-mapa")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("busca-lista")).toBeHidden();
  await expect(page.getByTestId("voltar-lista-mapa")).toBeVisible();
  await pilulaMapaVerde(page);
}

async function conferirTelaInteira(page: Page, largura: number) {
  const altura = page.viewportSize()!.height;
  const mapa = (await page.getByTestId("busca-mapa").boundingBox())!;
  expect(mapa.width, `${largura}: o mapa ocupa a largura da página`).toBeGreaterThan(largura * 0.9);
  expect(mapa.y + mapa.height, `${largura}: o mapa termina dentro da janela`).toBeLessThanOrEqual(altura);
  // Nada da página por cima nem por baixo do mapa (o rodapé começa depois dele).
  const rodape = await caixa(page, "footer");
  if (rodape) expect(rodape.top, `${largura}: o rodapé começa depois do mapa`).toBeGreaterThanOrEqual(mapa.y + mapa.height);
  const voltar = (await page.getByTestId("voltar-lista-mapa").boundingBox())!;
  expect(voltar.height, `${largura}: Voltar à lista com 44 px`).toBeGreaterThanOrEqual(44);
  expect(voltar.y + voltar.height, `${largura}: Voltar à lista dentro da janela`).toBeLessThanOrEqual(altura);
  expect(voltar.x, `${largura}: Voltar à lista no canto esquerdo do mapa`).toBeLessThan(mapa.x + mapa.width / 2);
  expect(Math.round(voltar.x - mapa.x), `${largura}: Voltar à lista a 24 px da borda esquerda do mapa`).toBe(24);
  expect(Math.round(mapa.y + mapa.height - (voltar.y + voltar.height)), `${largura}: Voltar à lista a 24 px do fundo do mapa`).toBe(24);
  const zoom = await caixa(page, ZOOM);
  expect(zoom, `${largura}: zoom presente`).toBeTruthy();
  expect(zoom!.bottom, `${largura}: zoom dentro da janela`).toBeLessThanOrEqual(altura);
  expect(zoom!.top, `${largura}: zoom no canto de baixo`).toBeGreaterThan(mapa.y + mapa.height / 2);
  expect(zoom!.left, `${largura}: zoom à direita`).toBeGreaterThan(mapa.x + mapa.width / 2);
  expect(await semRolagemLateral(page), `${largura}: sem rolagem lateral`).toBeLessThanOrEqual(1);
}

test.describe("T2342 — F4: mapa em tela inteira no computador", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("1280 px: lado a lado por padrão; Mapa abre a tela inteira; o pin abre o seu cartão; Voltar à lista volta", async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/buscar", { waitUntil: "networkidle" });
    await expect(page.locator(MAPA).first()).toBeAttached({ timeout: 30_000 });
    await expect(page.getByTestId("pilula-mapa")).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByTestId("busca-lista")).toBeVisible();
    await expect(page.getByTestId("voltar-lista-mapa")).toHaveCount(0);
    const lado = (await page.getByTestId("busca-mapa").boundingBox())!;
    expect(lado.width, "lado a lado: o mapa é a coluna da direita").toBeLessThan(1280 * 0.5);
    // Marca o mapa montado: voltar à lista não pode remontá-lo.
    await page.locator(MAPA).first().evaluate((e) => e.setAttribute("data-marca-t2342", "1"));

    await abrirTelaInteira(page);
    await conferirTelaInteira(page, 1280);
    const pins = page.getByTestId("pin-mapa");
    await expect(pins.first()).toBeAttached({ timeout: 20_000 });
    const id = (await pins.nth(1).getAttribute("data-id"))!;
    await pins.nth(1).dispatchEvent("click");
    await expect(page.getByTestId("card-pin-mapa")).toHaveAttribute("data-id", id);
    await expect(page.locator(`[data-testid="pin-mapa"][data-id="${id}"]`)).toHaveAttribute("data-ativo", "1");
    await page.screenshot({ path: "tests/laboratorio/saida/t2342-tela-inteira-1280.png" });

    await page.getByTestId("voltar-lista-mapa").click();
    await expect(page.getByTestId("busca-lista")).toBeVisible();
    await expect(page.getByTestId("pilula-mapa")).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByTestId("voltar-lista-mapa")).toHaveCount(0);
    await expect(page.locator(`${MAPA.split(", ").map((s) => `${s}[data-marca-t2342="1"]`).join(", ")}`), "o mesmo mapa, sem remontar").toHaveCount(1);
    // A pílula também fecha a tela inteira.
    await abrirTelaInteira(page);
    await page.getByTestId("pilula-mapa").click();
    await expect(page.getByTestId("busca-lista")).toBeVisible();
  });

  for (const [largura, altura] of [[1024, 768], [1440, 900]] as const) {
    test(`${largura} px: tela inteira sem rolagem lateral, Voltar à lista e zoom dentro da janela`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: altura });
      await page.goto("/buscar", { waitUntil: "networkidle" });
      await expect(page.locator(MAPA).first()).toBeAttached({ timeout: 30_000 });
      await abrirTelaInteira(page);
      await conferirTelaInteira(page, largura);
    });
  }
});

test.describe("T2342 — F5: mapa em cima e folha de cartões no celular", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("390 px (toque): cada pin põe o seu imóvel no topo da folha, sem cartão sobre o mapa; Lista volta", async ({ browser }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto("/buscar", { waitUntil: "networkidle" });
    await expect(page.getByTestId("folha-mapa")).toHaveCount(0);
    // Asserção alterada (E1373, 09/12): abaixo do lg o mapa abre pela pílula flutuante "Mapa | N imóveis"; a pílula Mapa da fila é só do computador.
    await expect(page.getByTestId("pilula-mapa")).toBeHidden();
    await page.getByTestId("pilula-mapa-flutuante").tap();
    await expect(page.getByTestId("pilula-mapa-flutuante")).toHaveCount(0);
    await expect(page.getByTestId("busca-lista")).toBeHidden();
    await expect(page.getByTestId("folha-mapa")).toBeVisible();
    await expect(page.locator(MAPA).first()).toBeAttached({ timeout: 30_000 });
    await expect(page.getByTestId("pin-mapa").first()).toBeAttached({ timeout: 20_000 });

    // O mapa vem antes da folha, e a folha começa logo abaixo dele.
    const mapa = (await page.getByTestId("busca-mapa").boundingBox())!;
    const folha = (await page.getByTestId("folha-mapa").boundingBox())!;
    expect(folha.y, "a folha fica por baixo do mapa").toBeGreaterThanOrEqual(mapa.y + mapa.height);
    expect(folha.y - (mapa.y + mapa.height), "sem buraco entre o mapa e a folha").toBeLessThanOrEqual(16);
    expect(mapa.height, "o mapa fica com perto de um terço da altura").toBeGreaterThan(844 * 0.25);
    expect(mapa.height).toBeLessThan(844 * 0.4);
    // Como no mockup: ao abrir, o mapa fica logo abaixo da faixa fixa dos filtros, o 1º cartão inteiro por baixo dele
    // (acima da barra de abas) e o 2º a espreitar.
    const faixa = (await page.getByTestId("busca-topo-fixo").boundingBox())!;
    expect(mapa.y - (faixa.y + faixa.height), "o mapa logo abaixo da faixa fixa").toBeLessThanOrEqual(16);
    expect(mapa.y).toBeGreaterThanOrEqual(faixa.y + faixa.height);
    const fimVisivel = (await caixa(page, 'nav[aria-label="Navegação principal"]'))?.top || 844;
    const c1 = (await page.getByTestId("cartao-folha-mapa").nth(0).boundingBox())!;
    const c2 = (await page.getByTestId("cartao-folha-mapa").nth(1).boundingBox())!;
    expect(c1.y + c1.height, "o 1º cartão inteiro à vista").toBeLessThanOrEqual(fimVisivel);
    expect(c2.y, "o 2º cartão a espreitar").toBeLessThan(fimVisivel);
    expect(c2.y + c2.height, "o 2º cartão só espreita").toBeGreaterThan(fimVisivel);

    // "Lista": área de toque e acima da barra de abas.
    const lista = (await page.getByTestId("botao-lista-mapa").boundingBox())!;
    expect(lista.height, "Lista com 44 px").toBeGreaterThanOrEqual(44);
    const abas = await caixa(page, 'nav[aria-label="Navegação principal"]');
    if (abas && abas.height > 0) expect(lista.y + lista.height, "Lista acima da barra de abas").toBeLessThanOrEqual(abas.top);

    await page.getByTestId("busca-mapa").scrollIntoViewIfNeeded();
    const ids = await page.getByTestId("pin-mapa").evaluateAll((els) => els.map((e) => e.getAttribute("data-id") ?? ""));
    expect(ids.length).toBeGreaterThan(1);
    for (const id of ids) {
      const pin = page.locator(`[data-testid="pin-mapa"][data-id="${id}"]`);
      if ((await pin.count()) === 0) continue; // agrupado no "+N" (E988) depois de um movimento do mapa
      await pin.dispatchEvent("click");
      await expect(page.getByTestId("cartao-folha-mapa").first(), `${id}: no topo da folha`).toHaveAttribute("data-id", id);
      await expect(pin, `${id}: pin destacado`).toHaveAttribute("data-ativo", "1");
      await expect(page.getByTestId("card-pin-mapa"), `${id}: sem cartão sobre o mapa`).toHaveCount(0);
      expect(await page.locator('[data-testid="pin-mapa"][data-ativo="1"]').count(), `${id}: um só pin destacado`).toBe(1);
    }
    expect(await semRolagemLateral(page)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: "tests/laboratorio/saida/t2342-mapa-390.png" });

    await page.getByTestId("botao-lista-mapa").tap();
    await expect(page.getByTestId("busca-lista")).toBeVisible();
    await expect(page.getByTestId("folha-mapa")).toHaveCount(0);
    await expect(page.getByTestId("botao-lista-mapa")).toHaveCount(0);
    await expect(page.getByTestId("pilula-mapa-flutuante")).toBeVisible();
    await ctx.close();
  });

  test("768 px: a vista do mapa com a folha, sem rolagem lateral", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 768, height: 1024 }, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto("/buscar", { waitUntil: "networkidle" });
    // Asserção alterada (E1373, 09/12): abaixo do lg o mapa abre pela pílula flutuante "Mapa | N imóveis"; a pílula Mapa da fila é só do computador.
    await page.getByTestId("pilula-mapa-flutuante").tap();
    await expect(page.getByTestId("folha-mapa")).toBeVisible();
    await expect(page.locator(MAPA).first()).toBeAttached({ timeout: 30_000 });
    await expect(page.getByTestId("cartao-folha-mapa").first()).toBeVisible();
    expect(await semRolagemLateral(page)).toBeLessThanOrEqual(1);
    const lista = (await page.getByTestId("botao-lista-mapa").boundingBox())!;
    expect(lista.height).toBeGreaterThanOrEqual(44);
    expect(lista.y + lista.height).toBeLessThanOrEqual(1024);
    await ctx.close();
  });
});
