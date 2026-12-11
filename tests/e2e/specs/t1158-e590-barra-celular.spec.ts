import { test, expect, devices, type Page } from "@playwright/test";

/**
 * T1158 — E590 (relato do Daniel, celular, 05/11): "Nível" na barra da busca sem as opções. Causa: sem anúncio com nível
 * na busca (Uberlândia para quem não é conta de teste), o painel trocava as opções por um aviso. Correção: as 3 opções
 * aparecem SEMPRE com o contador (zero = desabilitada) e a nota fica embaixo.
 * Guarda: no celular (toque), cada pílula da barra — Datas, Tipo, Preço, Nível, Ordenar — abre o painel DENTRO da tela,
 * com conteúdo (opções ou o aviso do nível), e Tipo/Preço/Ordenar/Nível aplicam (URL e pílula). @criticos
 * E1390 (busca à FF, 10/12): as pílulas saíram da barra. As datas abrem pela linha de resumo (barra-abrir → painel
 * painel-pilula-busca); Tipo, Preço, Nível e Ordenar moram em seções da folha "Filtros" (pilula-mais). A guarda segue a
 * mesma: cada painel/folha abre DENTRO da tela por toque, com as opções, e cada escolha aplica (URL e barra).
 */
test.use({ ...devices["Pixel 7"], viewport: { width: 390, height: 844 } });

const URL_BUSCA = "/buscar?local=Uberl%C3%A2ndia";

/** O painel (ou a folha) inteiro na largura da tela e começando dentro dela. */
async function dentroDaTela(page: Page, painel: import("@playwright/test").Locator, nome: string) {
  const vp = page.viewportSize()!;
  // A folha sobe de baixo (animação): espera assentar dentro da tela.
  await expect(async () => {
    const box = (await painel.boundingBox())!;
    expect(box.x, `${nome}: painel dentro da tela (esquerda)`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, `${nome}: painel dentro da tela (direita)`).toBeLessThanOrEqual(vp.width + 1);
    expect(box.y, `${nome}: painel começa dentro da tela`).toBeLessThan(vp.height - 40);
  }).toPass({ timeout: 5_000 });
}

// Asserção alterada (E1390, 10/12): as datas abrem pela linha de resumo da barra (barra-abrir), num painel só com o local.
async function abrirDatas(page: Page) {
  await expect(async () => {
    await page.goto(URL_BUSCA, { waitUntil: "domcontentloaded" });
    await page.getByTestId("barra-abrir").tap({ timeout: 5_000 });
    await expect(page.getByTestId("folha-busca")).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 60_000 });
  // Asserção alterada (E1397, 11/12): a barra abre a folha "Buscar" (folha-busca); "Quando?" e Moradores são seções
  // irmãs dentro dela, por isso devolve-se a folha inteira.
  const painel = page.getByTestId("folha-busca");
  await dentroDaTela(page, painel, "datas");
  return painel;
}

// Asserção alterada (E1390, 10/12): Tipo, Preço, Nível e Ordenar moram em seções da folha "Filtros" (pilula-mais),
// fechadas ao abrir; abre-se a folha por toque e, nela, a seção.
async function abrirSecaoPorToque(page: Page, secao: string) {
  await expect(async () => {
    await page.goto(URL_BUSCA, { waitUntil: "domcontentloaded" });
    await page.getByTestId("pilula-mais").tap({ timeout: 5_000 });
    await expect(page.getByTestId("painel-filtros")).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 60_000 });
  await dentroDaTela(page, page.getByTestId("painel-filtros"), secao);
  const botao = page.getByTestId(`secao-${secao}-abrir`);
  await botao.tap();
  await expect(botao).toHaveAttribute("aria-expanded", "true");
  const corpo = page.getByTestId(`secao-${secao}-corpo`);
  await expect(corpo).toBeVisible();
  return corpo;
}

/** Aplica a folha por toque ("Mostrar N imóveis"); a folha fecha. */
async function aplicarPorToque(page: Page) {
  await page.getByTestId("aplicar-filtros").tap();
  await expect(page.getByTestId("painel-filtros")).toBeHidden();
}

test("celular: Datas, Tipo, Preço, Nível e Ordenar abrem dentro da tela e aplicam por toque @criticos", async ({ page }) => {
  test.setTimeout(240_000);

  // Datas: o campo de entrada e os moradores.
  const datas = await abrirDatas(page);
  await expect(datas.getByTestId("pilula-datas-entrada")).toBeVisible();
  await expect(datas.getByTestId("pilula-datas-moradores")).toBeVisible();

  // Tipo e Preço: a primeira opção com imóvel aplica (URL + barra).
  for (const [secao, prefixo, param] of [["tipo", "faceta-tipo-", "tipo="], ["preco", "faceta-preco-", "preco="]] as const) {
    const corpo = await abrirSecaoPorToque(page, secao);
    // Só os BOTÕES de opção (o contador "-n" é um <span> com o mesmo prefixo e nunca fica desabilitado).
    const opcoes = corpo.locator(`button[data-testid^="${prefixo}"]`);
    await expect(opcoes.first(), `${secao}: as opções aparecem`).toBeVisible();
    const opcao = corpo.locator(`button[data-testid^="${prefixo}"]:not([disabled])`).first();
    if ((await opcao.count()) === 0) continue; // nenhuma opção com imóvel nesta base: o painel já foi conferido
    await opcao.tap();
    // Asserção alterada (E1390, 10/12): a escolha da folha vale no "Mostrar N imóveis".
    await aplicarPorToque(page);
    await expect(page).toHaveURL(new RegExp(param));
    // Asserção alterada (E1390, 10/12): o valor aparece na barra — o preço na linha de resumo; o tipo no selo do botão Filtros.
    // Asserção alterada (E1397, 11/12): o resumo da barra segue o app real — "·" entre as partes e "Adicionar orçamento".
    if (secao === "preco") await expect(page.getByTestId("barra-resumo")).not.toContainText("Adicionar orçamento");
    else await expect(page.getByTestId("pilula-mais")).toHaveAttribute("data-n", "1");
  }

  // Nível (E590 + E452): o grupo só existe quando há nível no resultado; aí, as 3 opções com o contador e a primeira
  // com imóvel aplica. Sem nível na busca, o grupo não aparece (nunca um painel só com texto).
  // Asserção alterada (E1390, 10/12): a pílula "Nível" virou o grupo painel-nivel da seção "Só na Viva" da folha.
  const soNaViva = await abrirSecaoPorToque(page, "so-na-viva");
  if ((await soNaViva.getByTestId("painel-nivel").count()) === 0) {
    await expect(soNaViva.locator('[data-testid^="faceta-nivel-"]')).toHaveCount(0);
  } else {
    const nivel = soNaViva.getByTestId("painel-nivel");
    const opcoes = nivel.locator('button[data-testid^="faceta-nivel-"]');
    await expect(opcoes).toHaveCount(3);
    for (const v of ["essencial", "conforto", "premium"]) {
      await expect(nivel.getByTestId(`faceta-nivel-${v}`)).toBeVisible();
      await expect(nivel.getByTestId(`faceta-nivel-${v}-n`)).toHaveText(/·\s*\d+/);
    }
    const comImovel = nivel.locator('button[data-testid^="faceta-nivel-"]:not([disabled])').first();
    await expect(comImovel, "o grupo só aparece com pelo menos uma opção selecionável").toHaveCount(1);
    await comImovel.tap();
    await aplicarPorToque(page);
    await expect(page).toHaveURL(/nivel=/);
    // Asserção alterada (E1390, 10/12): o nível ligado aparece no selo do botão Filtros.
    await expect(page.getByTestId("pilula-mais")).toHaveAttribute("data-n", "1");
  }

  // Ordenar: tocar aplica.
  // Asserção alterada (E1390, 10/12): a ordem mora na seção "Ordenar" da folha e vale na hora (sem "Mostrar N imóveis");
  // a opção fica marcada (radio).
  const ordenar = await abrirSecaoPorToque(page, "ordenar");
  await ordenar.getByTestId("faceta-ordem-price-asc").tap();
  await expect(page).toHaveURL(/ordem=price-asc/);
  await expect(ordenar.getByTestId("faceta-ordem-price-asc")).toHaveAttribute("aria-checked", "true");
});
