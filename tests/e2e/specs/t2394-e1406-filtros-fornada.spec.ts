import { test, expect, type Page } from "@playwright/test";

/*
  T2394 — ORDEM-DUET-2404: as curas dos filtros da /buscar (E1406 a E1413) e os menores M8 e M9. Achados da varredura da
  Pista 3 (ordem 2358, produção, sem sessão, 390 e 1280). Visitante, a 390 (as folhas) e a 1280 (o mesmo estado).
    E1406 — mínimo e máximo juntos sobrevivem ao URL e voltam dele.
    E1407 — a folha Buscar e a folha Filtros mostram o mesmo preço (um só estado, um só valor).
    E1408 — o "Limpar filtros" do estado vazio limpa tudo.
    E1409 — o "Limpar tudo" da folha Filtros também tira os Moradores.
    E1410 — a cidade sem acento ou em maiúsculas no URL dá a mesma lista.
    E1411 — o estado vazio não fala de uma data que ninguém escolheu.
    E1412 — o "Número exato" dos banheiros está também na folha Filtros.
    E1413 — "Menor preço" ordena pelo número que o cartão mostra.
    M8   — a cidade do título vem da lista oficial ("uberlandia" → "Uberlândia"; "sao paulo" → "São Paulo").
    M9   — o "Número exato" só aparece depois de escolher um número, e diz "Exatamente {n}".
*/
const CIDADE = "Uberl%C3%A2ndia";

async function abrir(page: Page, q: string, largura = 390) {
  await page.setViewportSize({ width: largura, height: 844 });
  await page.goto(`/buscar${q}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("barra-busca")).toBeVisible();
  await expect(page.getByTestId("titulo-busca")).toBeVisible({ timeout: 20_000 });
  // A /buscar lê o URL num efeito depois de montar: antes disso a lista e o título são os da busca sem filtro. Só se mede
  // depois de a cidade do URL chegar à barra (senão a contagem é a de antes da leitura, e a trava passa por engano).
  if (/[?&]local=/.test(q)) await expect.poll(() => page.getByTestId("barra-local").getAttribute("data-valor")).not.toBe("");
  await page.waitForLoadState("networkidle").catch(() => {});
}
const params = (page: Page) => new URL(page.url()).searchParams;
const n = async (page: Page) => page.getByTestId("card-resultado").count();
const reais = (t: string) => Number(t.replace(/[^\d,]/g, "").split(",")[0]);

async function abrirFiltros(page: Page, secao?: string) {
  await page.getByTestId("pilula-mais").click();
  await expect(page.getByTestId("aplicar-filtros")).toBeVisible();
  if (secao) await page.getByTestId(`secao-${secao}-abrir`).click();
}

test("E1406: ?precomin e ?preco juntos sobrevivem à carga e ao recarregar", async ({ page }) => {
  await abrir(page, `?local=${CIDADE}&precomin=2500&preco=3500`);
  await expect.poll(() => params(page).get("precomin")).toBe("2500");
  expect(params(page).get("preco")).toBe("3500");
  await expect(page.getByTestId("barra-resumo")).toContainText("R$ 2.500 a R$ 3.500");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("barra-resumo")).toContainText("R$ 2.500 a R$ 3.500");
  expect(params(page).get("precomin")).toBe("2500");
});

test("E1407: o 5.000+ da folha Filtros aparece na folha Buscar; um teto na folha Buscar troca-o nas duas", async ({ page }) => {
  // O 5.000+ entra pelo URL — o mesmo estado que a barra do Preço da folha Filtros escreve. Clicar na faceta não serve:
  // sem imóvel de R$ 5.000+ (o laboratório e os exemplos), ela fica em cinza (E42) e o clique não passa.
  await abrir(page, `?local=${CIDADE}&precomin=5000`);
  await expect.poll(() => params(page).get("precomin")).toBe("5000");
  await abrirFiltros(page, "preco");
  await expect(page.getByTestId("faceta-preco-min-5000"), "a folha Filtros mostra o 5.000+").toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("aplicar-filtros")).toHaveCount(0);
  await page.getByTestId("barra-abrir").click();
  const orc = page.getByTestId("folha-busca-orcamento");
  await expect(orc.locator("option:checked")).toHaveText("R$ 5.000+");
  await orc.selectOption({ label: "Até R$ 2.500" });
  await page.getByTestId("folha-busca-buscar").click();
  await expect.poll(() => params(page).get("preco")).toBe("2500");
  expect(params(page).get("precomin"), "o teto escolhido apaga o mínimo escondido").toBeNull();
  await expect(page.getByTestId("barra-resumo")).toContainText("Até R$ 2.500");
  await abrirFiltros(page, "preco");
  await expect(page.getByTestId("faceta-preco-2500")).toHaveAttribute("aria-checked", "true");
  await expect(page.getByTestId("faceta-preco-min-5000")).toHaveAttribute("aria-checked", "false");
});

// Tudo o que a /buscar aceita no URL e que conta como filtro (o estado vazio vem de 5 quartos exatos).
const TUDO = `?local=${CIDADE}&precomin=2500&preco=5000&quartos=5&exato=1&banheiros=2&exatob=1&adultos=3&criancas=1&pet=1&silencioso=1&contas=1&precojusto=1&negocia=1&tipo=apartamento`;
const FILTROS_DO_URL = ["precomin", "preco", "quartos", "exato", "banheiros", "exatob", "adultos", "criancas", "pet", "silencioso", "contas", "precojusto", "negocia", "tipo"];

test("E1408: o 'Limpar filtros' do estado vazio limpa tudo", async ({ page }) => {
  await abrir(page, TUDO);
  await expect(page.getByTestId("busca-vazia")).toBeVisible();
  await page.getByTestId("busca-vazia-limpar").click();
  await expect.poll(() => FILTROS_DO_URL.filter((k) => params(page).has(k)), { message: "nenhum filtro fica no URL" }).toEqual([]);
  await expect(page.getByTestId("pilula-mais")).toHaveAttribute("data-n", "0");
  expect(await n(page)).toBeGreaterThan(0);
});

test("E1409: o 'Limpar tudo' da folha Filtros tira também os Moradores", async ({ page }) => {
  await abrir(page, `?local=${CIDADE}&adultos=3&criancas=1&pet=1&silencioso=1`);
  await expect.poll(() => params(page).get("adultos")).toBe("3");
  await abrirFiltros(page);
  await page.getByTestId("limpar-tudo").click();
  await expect.poll(() => FILTROS_DO_URL.filter((k) => params(page).has(k)), { message: "nem os moradores ficam" }).toEqual([]);
  expect(params(page).get("local"), "a cidade não é filtro: fica").toBe("Uberlândia");
});

for (const local of ["uberlandia", "UBERLANDIA", "UBERL%C3%82NDIA"]) {
  test(`E1410 + M8: ?local=${decodeURIComponent(local)} dá a mesma lista e o título diz "Uberlândia"`, async ({ page }) => {
    await abrir(page, `?local=${CIDADE}`);
    const certo = await n(page);
    expect(certo).toBeGreaterThan(0);
    await abrir(page, `?local=${local}`);
    await expect.poll(() => n(page)).toBe(certo);
    await expect(page.getByTestId("titulo-busca-local")).toHaveText("Uberlândia");
  });
}

test("M8: cidade fora da lista atendida — o título usa o nome oficial ('sao paulo' → 'São Paulo')", async ({ page }) => {
  await abrir(page, "?local=sao%20paulo");
  await expect(page.getByTestId("busca-vazia-titulo")).toContainText("São Paulo");
  await expect(page.getByTestId("busca-vazia-titulo")).not.toContainText("sao paulo");
});

test("E1411: o estado vazio sem data escolhida não fala de data", async ({ page }) => {
  await abrir(page, `?local=${CIDADE}&quartos=5&exato=1`);
  await expect(page.getByTestId("busca-vazia")).toBeVisible();
  const texto = `${await page.getByTestId("busca-vazia-titulo").innerText()} ${await page.getByTestId("busca-vazia-proxima").innerText()}`;
  expect(texto).not.toMatch(/data|disponível a partir/i);
  expect(texto).toMatch(/filtro/);
});

test("E1412 + M9: na folha Filtros, o 'Número exato' de quartos e de banheiros só aparece com um número, e diz 'Exatamente {n}'", async ({ page }) => {
  await abrir(page, `?local=${CIDADE}`);
  await abrirFiltros(page, "quartos");
  const corpo = page.getByTestId("secao-quartos-corpo");
  await expect(corpo.getByTestId("faceta-exato"), "M9: escondido antes de escolher").toHaveCount(0);
  await expect(corpo.getByTestId("faceta-exato-banheiros")).toHaveCount(0);
  // O número tem de ter estoque (os outros ficam em cinza): 1 quarto e 1 banheiro existem no laboratório e nos exemplos.
  await corpo.getByTestId("faceta-quartos-1").click();
  await expect(corpo.getByTestId("faceta-exato")).toBeVisible();
  await expect(corpo.getByTestId("rotulo-exato")).toHaveText("Exatamente 1");
  await corpo.getByTestId("faceta-banheiros-1").click();
  await expect(corpo.getByTestId("faceta-exato-banheiros"), "E1412: também na folha Filtros").toBeVisible();
  await expect(corpo.getByTestId("rotulo-exato-banheiros")).toHaveText("Exatamente 1");
  // Desmarcar o número tira o "exato" junto (não fica ligado às escondidas).
  await corpo.getByTestId("faceta-exato").check();
  await corpo.getByTestId("faceta-quartos-1").click();
  await expect(corpo.getByTestId("faceta-exato")).toHaveCount(0);
  await page.getByTestId("aplicar-filtros").click();
  await expect.poll(() => params(page).has("exato")).toBe(false);
});

test("M9: na folha dedicada Quartos e banheiros, a mesma regra", async ({ page }) => {
  await abrir(page, `?local=${CIDADE}`);
  await page.getByTestId("pilula-quartos").click();
  const folha = page.getByTestId("folha-quartos");
  await expect(folha.getByTestId("faceta-exato")).toHaveCount(0);
  await folha.getByTestId("faceta-quartos-1").click();
  await expect(folha.getByTestId("rotulo-exato")).toHaveText("Exatamente 1");
});

for (const largura of [390, 1280]) {
  test(`E1413 a ${largura}: "Menor preço" ordena pelo total que o cartão mostra`, async ({ page }) => {
    await abrir(page, `?local=${CIDADE}&ordem=price-asc`, largura);
    await expect.poll(() => n(page)).toBeGreaterThan(3);
    const totais = (await page.getByTestId("cartao-preco-total").allInnerTexts()).map(reais);
    expect(totais.length).toBeGreaterThan(3);
    expect(totais, `ordem crescente do número do cartão: ${totais.join(", ")}`).toEqual([...totais].sort((a, b) => a - b));
  });
}
