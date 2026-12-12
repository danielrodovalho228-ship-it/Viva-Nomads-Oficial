import { test, expect, type Page } from "@playwright/test";

/*
  T2373 — E1390 (busca à FF; decisão do Daniel, 10/12): a barra de busca da /buscar, a linha de controles e as duas
  folhas de filtros, com a regra de enquadramento de LARGURA CHEIA no celular. Visitante.
    1. Varredura a 390 e 360 px: a barra (cartão branco) e a linha de controles vão de fora a fora — só a margem pequena
       (16 px) de cada lado, nada de coluna estreita centrada; o cartão do imóvel e a foto ocupam a largura do conteúdo;
       sem rolagem lateral; todo controle da barra com 44 px de toque.
    2. Sequência do mockup (mockup-buscar-filtros-sequencia): (1) a busca; (2) a folha "Quartos e banheiros"; (3) a folha
       "Filtros" com as seções fechadas; (4) a mesma folha com uma seção aberta (a cascata). Capturas em
       tests/laboratorio/saida/t2373-*.png.
    3. Comportamento: o interruptor Pets liga ?pet=1; a folha dedicada aplica ?quartos= e ?banheiros=; a ordem das seções.
    4. 1280 px: a barra e a linha de controles ficam numa linha; a pílula Mapa aparece.
*/
const SAIDA = "tests/laboratorio/saida";
const MARGEM = 16;
const SECOES = ["Preço", "Tipo de imóvel", "Quartos e banheiros", "Comodidades", "Acessibilidade", "Só na Viva", "Ordenar"];

async function abrirBusca(page: Page, largura: number, q = "") {
  await page.setViewportSize({ width: largura, height: 844 });
  await page.goto(`/buscar${q}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("barra-busca")).toBeVisible();
  await expect(page.getByTestId("cartao-imovel").first()).toBeVisible({ timeout: 20_000 });
}

const caixa = async (page: Page, id: string) => (await page.getByTestId(id).first().boundingBox())!;

for (const largura of [390, 360] as const) {
  test(`${largura} px — barra, linha de controles e cartão de fora a fora (só a margem pequena)`, async ({ page }) => {
    await abrirBusca(page, largura);
    const util = largura - 2 * MARGEM;
    for (const id of ["barra-busca", "linha-controles", "cartao-imovel"]) {
      const b = await caixa(page, id);
      expect(Math.round(b.x), `${id}: começa na margem de 16 px`).toBe(MARGEM);
      expect(Math.round(b.width), `${id}: ocupa a largura toda do conteúdo`).toBe(util);
    }
    // A foto ocupa a largura do cartão (só o respiro do próprio cartão, o do mockup do E1358).
    const cartao = await caixa(page, "cartao-imovel");
    const foto = await caixa(page, "cartao-foto");
    expect(Math.round(cartao.x + cartao.width - (foto.x + foto.width))).toBe(Math.round(foto.x - cartao.x));
    expect(foto.width).toBeGreaterThan(util - 32);
    // A linha de controles é preenchida: Quartos e banheiros estica até o Pets; nada passa da borda.
    const q = await caixa(page, "pilula-quartos");
    const pets = await caixa(page, "pilula-pets");
    const salvar = await caixa(page, "salvar-busca");
    expect(Math.round(q.x)).toBe(MARGEM);
    expect(Math.round(salvar.x + salvar.width)).toBe(largura - MARGEM);
    expect(pets.x).toBeGreaterThan(q.x + q.width);
    // A partir de 390 o rótulo "Quartos e banheiros" cabe inteiro (sem reticências); a 360 pode encurtar.
    if (largura >= 390) {
      const corte = await page.getByTestId("pilula-quartos").locator("span").first().evaluate((e) => e.scrollWidth - e.clientWidth);
      expect(corte, "rótulo Quartos e banheiros inteiro").toBeLessThanOrEqual(0);
    }
    // Toque de 44 px.
    for (const id of ["barra-voltar", "barra-abrir", "pilula-mais", "pilula-pets", "salvar-busca"]) {
      const b = await caixa(page, id);
      expect(b.height, `${id}: 44 px de altura`).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    // O texto da barra: a cidade em negrito e a linha de resumo.
    // Asserção alterada (E1397, 11/12): o resumo da barra segue o app real — "·" entre as partes e "Adicionar orçamento".
    await expect(page.getByTestId("barra-resumo")).toHaveText(/^Adicionar datas · /);
    expect(Number(await page.getByTestId("barra-local").evaluate((e) => getComputedStyle(e).fontWeight))).toBeGreaterThanOrEqual(600);
    if (largura === 390) await page.screenshot({ animations: "disabled", path: `${SAIDA}/t2373-1-busca-390.png` });
  });
}

test("390 px — sequência do mockup: folha Quartos e banheiros, folha Filtros fechada e com a cascata aberta", async ({ page }) => {
  await abrirBusca(page, 390);

  // (2) Quartos e banheiros.
  await page.getByTestId("pilula-quartos").click();
  const folhaQ = page.getByTestId("folha-quartos");
  await expect(folhaQ).toBeVisible();
  // Asserção alterada (M9, 11/12): o "exato" só aparece depois de escolher um número (verificado logo abaixo).
  for (const id of ["faceta-studio", "faceta-quartos-1", "faceta-quartos-5", "faceta-banheiros-1", "faceta-banheiros-5", "limpar-quartos", "limpar-banheiros", "aplicar-quartos"]) {
    await expect(page.getByTestId(id), id).toBeVisible();
  }
  await expect(page.getByTestId("faceta-exato")).toHaveCount(0);
  // Barras segmentadas de largura cheia: os 6 segmentos de Quartos somam a largura da barra.
  const barra = await caixa(page, "barra-quartos");
  const s1 = await caixa(page, "faceta-studio");
  const s6 = await caixa(page, "faceta-quartos-5");
  expect(Math.round(s6.x + s6.width - s1.x)).toBeGreaterThanOrEqual(Math.round(barra.width) - 2);
  await page.screenshot({ animations: "disabled", path: `${SAIDA}/t2373-2-quartos-390.png` });
  await page.getByTestId("faceta-quartos-1").click();
  await expect(page.getByTestId("faceta-quartos-1")).toHaveAttribute("aria-checked", "true");
  await expect(page.getByTestId("rotulo-exato")).toHaveText("Exatamente 1");
  await page.getByTestId("faceta-banheiros-1").click();
  await page.getByTestId("aplicar-quartos").click();
  await expect(folhaQ).toBeHidden();
  await expect(page).toHaveURL(/quartos=1/);
  await expect(page).toHaveURL(/banheiros=1/);
  await expect(page.getByTestId("pilula-quartos")).toHaveAttribute("data-valor", "1+ quarto · 1+ banh.");

  // (3) Filtros: caixas rápidas e as sete seções, fechadas, na ordem.
  await page.getByTestId("pilula-mais").click();
  const folha = page.getByTestId("painel-filtros");
  await expect(folha).toBeVisible();
  await expect(page.getByTestId("caixas-rapidas")).toBeVisible();
  const titulos = await folha.locator('[data-testid^="secao-"][data-testid$="-abrir"]').allInnerTexts();
  expect(titulos.map((t) => t.replace(/\s*\(\d+\)\s*$/, "").trim())).toEqual(SECOES);
  const abertas = await folha.locator('[data-testid$="-abrir"][aria-expanded="true"]').count();
  expect(abertas, "nenhuma seção aberta ao abrir").toBe(0);
  await expect(page.getByTestId("aplicar-filtros")).toHaveText(/^Mostrar \d+ imóve(l|is)$/);
  await page.screenshot({ animations: "disabled", path: `${SAIDA}/t2373-3-filtros-390.png` });

  // (4) A cascata: Comodidades aberta, caixas de marcar em duas colunas.
  await page.getByTestId("secao-comodidades-abrir").click();
  await expect(page.getByTestId("secao-comodidades-abrir")).toHaveAttribute("aria-expanded", "true");
  const garagem = await caixa(page, "faceta-comodidade-garagem");
  const lavar = await caixa(page, "faceta-comodidade-lavar");
  expect(Math.abs(garagem.y - lavar.y), "duas colunas: a 1ª linha lado a lado").toBeLessThan(4);
  expect(lavar.x).toBeGreaterThan(garagem.x + 100);
  await page.screenshot({ animations: "disabled", path: `${SAIDA}/t2373-4-filtros-cascata-390.png` });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

// Pista 3 (ORDEM-DUET-2302): conformidade com os mockups aprovados (Canal: MOCKUP-E1390-sequencia-aprovada.html, passos 2 e
// 4; MOCKUP-E1390-filtros-aprovado.html). "Número exato" logo abaixo de CADA barra na folha dedicada (o dos Banheiros é
// independente, ?exatob=1); as barras são pílulas; na folha Filtros, "Limpar" por grupo e só o "Número exato" dos Quartos.
test("390 px — mockup: 'Número exato' abaixo de cada barra, independentes; barras em pílula; Limpar por grupo nas duas folhas", async ({ page }) => {
  await abrirBusca(page, 390);
  await page.getByTestId("pilula-quartos").click();
  const folhaQ = page.getByTestId("folha-quartos");
  await expect(folhaQ).toBeVisible();
  // Asserção alterada (M9, 11/12): os dois "exato" só aparecem com um número escolhido — escolhe-se 1 e 1 para medir.
  await page.getByTestId("faceta-quartos-1").click();
  await page.getByTestId("faceta-banheiros-1").click();
  const bq = await caixa(page, "barra-quartos");
  const eq = await caixa(page, "faceta-exato");
  const bb = await caixa(page, "barra-banheiros");
  const eb = await caixa(page, "faceta-exato-banheiros");
  expect(eq.y, "Número exato dos Quartos abaixo da barra dos Quartos").toBeGreaterThanOrEqual(bq.y + bq.height - 1);
  expect(bb.y, "a barra dos Banheiros vem depois do Número exato dos Quartos").toBeGreaterThanOrEqual(eq.y + eq.height - 1);
  expect(eb.y, "Número exato dos Banheiros abaixo da barra dos Banheiros").toBeGreaterThanOrEqual(bb.y + bb.height - 1);
  const raio = await folhaQ.getByTestId("barra-quartos").getByRole("radiogroup").evaluate((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius));
  expect(raio, "barra segmentada em pílula").toBeGreaterThanOrEqual(20);
  // O exato dos Banheiros não liga o dos Quartos, e vai à URL como ?exatob=1. (Desfaz-se o quarto escolhido para medir.)
  await page.getByTestId("faceta-quartos-1").click();
  await expect(page.getByTestId("faceta-exato")).toHaveCount(0);
  await expect(page.getByTestId("faceta-exato-banheiros")).toBeEnabled();
  await page.getByTestId("faceta-exato-banheiros").check();
  await expect(page.getByTestId("faceta-banheiros-1")).toHaveText("1");
  await expect(page.getByTestId("faceta-quartos-1")).toHaveText("1+");
  await page.getByTestId("aplicar-quartos").click();
  await expect(folhaQ).toBeHidden();
  await expect(page).toHaveURL(/[?&]exatob=1/);
  await expect(page).not.toHaveURL(/[?&]exato=1/);
  await expect(page.getByTestId("pilula-quartos")).toHaveAttribute("data-valor", "1 banh.");
  // Asserção alterada (E1412/M9, 11/12): na folha Filtros, o mesmo controlo — o exato dos Banheiros escolhido aparece
  // (marcado), e o dos Quartos não, porque não há número de quartos escolhido.
  await page.getByTestId("pilula-mais").click();
  await page.getByTestId("secao-quartos-abrir").click();
  const corpo = page.getByTestId("secao-quartos-corpo");
  await expect(corpo.getByTestId("limpar-quartos")).toBeVisible();
  await expect(corpo.getByTestId("limpar-banheiros")).toBeVisible();
  await expect(corpo.getByTestId("faceta-exato-banheiros")).toBeChecked();
  await expect(corpo.getByTestId("rotulo-exato-banheiros")).toHaveText("Exatamente 1");
  await expect(corpo.getByTestId("faceta-exato")).toHaveCount(0);
});

test("390 px — Pets: o interruptor liga e desliga o mesmo ?pet=1 da folha", async ({ page }) => {
  await abrirBusca(page, 390);
  const pets = page.getByTestId("pilula-pets");
  await expect(pets).toHaveAttribute("role", "switch");
  await expect(pets).toHaveAttribute("aria-checked", "false");
  await pets.click();
  await expect(pets).toHaveAttribute("aria-checked", "true");
  await expect(page).toHaveURL(/[?&]pet=1/);
  await pets.click();
  await expect(pets).toHaveAttribute("aria-checked", "false");
  await expect(page).not.toHaveURL(/[?&]pet=1/);
});

test("1280 px — barra e linha de controles numa linha só; a pílula Mapa aparece", async ({ page }) => {
  await abrirBusca(page, 1280);
  const b = await caixa(page, "barra-busca");
  const l = await caixa(page, "linha-controles");
  expect(Math.abs(b.y + b.height / 2 - (l.y + l.height / 2))).toBeLessThan(8);
  await expect(page.getByTestId("pilula-mapa")).toBeVisible();
  await page.screenshot({ animations: "disabled", path: `${SAIDA}/t2373-5-busca-1280.png` });
});

test("1440 px — fechar o painel de Local e datas devolve a página ao topo (a barra à vista, com o foco)", async ({ page }) => {
  // Achado do E1390 (10/12): o "Fechar" fica no fim do painel alto; fechar deixava a página ~587 px abaixo, no meio da lista.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/buscar", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("cartao-imovel").first()).toBeVisible({ timeout: 20_000 });
  await page.getByTestId("barra-abrir").click();
  // Asserção alterada (E1397, 11/12): o painel virou a folha "Buscar" (folha-busca), fechada pelo X ("Fechar"); a regra
  // (a página volta ao topo, a barra à vista e com o foco) é a mesma.
  await page.getByTestId("folha-busca").getByRole("button", { name: "Fechar" }).click();
  await expect(page.getByTestId("folha-busca")).toHaveCount(0);
  await expect(page.getByTestId("barra-abrir")).toBeFocused();
  await expect(page.getByTestId("barra-abrir")).toBeInViewport({ ratio: 1 });
  // e não fica tapada pelo cabeçalho preso do site.
  const cab = (await page.locator("header").first().boundingBox())!;
  const barra = (await page.getByTestId("barra-busca").boundingBox())!;
  expect(barra.y, "a barra abaixo do cabeçalho").toBeGreaterThanOrEqual(cab.y + cab.height);
});
