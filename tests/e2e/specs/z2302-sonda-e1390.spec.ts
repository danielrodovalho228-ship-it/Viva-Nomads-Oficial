import { test, expect, type Page } from "@playwright/test";

// Sonda da Pista 3 (ORDEM-DUET-2302): lê o que a busca nova MOSTRA, para comparar com os mockups aprovados. Sem asserções de produto.
const log = (k: string, v: unknown) => console.log(`SONDA ${k} :: ${typeof v === "string" ? v.replace(/\s*\n\s*/g, " | ") : JSON.stringify(v)}`);

async function abrir(page: Page, largura: number, q = "") {
  await page.setViewportSize({ width: largura, height: 844 });
  await page.goto(`/buscar${q}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("barra-busca")).toBeVisible();
  await expect(page.getByTestId("cartao-imovel").first()).toBeVisible({ timeout: 20_000 });
}

test("sonda 390 — barra, controles, folhas e textos", async ({ page }) => {
  test.setTimeout(180_000);
  await abrir(page, 390);
  log("barra", await page.getByTestId("barra-busca").innerText());
  log("linha-controles", await page.getByTestId("linha-controles").innerText());
  await page.waitForTimeout(1500);
  for (const id of ["pilula-mapa-flutuante", "pilula-mapa"]) {
    const l = page.getByTestId(id);
    log(`${id}.count`, await l.count());
    if (await l.count()) log(`${id}.visivel`, await l.first().isVisible());
    if (await l.count()) log(`${id}.texto`, await l.first().innerText().catch(() => "?"));
  }
  log("mapa-texto-qualquer", await page.locator("text=/imóveis/").allInnerTexts().then((a) => a.slice(0, 6)));
  log("aria pilula-mais", await page.getByTestId("pilula-mais").getAttribute("aria-label"));

  await page.getByTestId("pilula-quartos").click();
  const fq = page.getByTestId("folha-quartos");
  await expect(fq).toBeVisible();
  log("folha-quartos", await fq.innerText());
  const ordem = await fq.locator('[data-testid="barra-quartos"], [data-testid="barra-banheiros"], [data-testid="faceta-exato"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")));
  log("folha-quartos.ordem", ordem);
  log("folha-quartos.n-exato", await fq.getByText("Número exato").count());
  const raio = await fq.locator('[data-testid="barra-quartos"] [role="radiogroup"]').evaluate((e) => getComputedStyle(e).borderRadius);
  log("folha-quartos.raio-barra", raio);
  await page.keyboard.press("Escape");
  await expect(fq).toBeHidden();

  await page.getByTestId("pilula-mais").click();
  const folha = page.getByTestId("painel-filtros");
  await expect(folha).toBeVisible();
  log("filtros.fechada", await folha.innerText());
  for (const s of ["preco", "tipo", "quartos", "comodidades", "acessibilidade", "so-na-viva", "ordenar"]) {
    const b = page.getByTestId(`secao-${s}-abrir`);
    if (!(await b.count())) { log(`secao-${s}`, "AUSENTE"); continue; }
    if ((await b.getAttribute("aria-expanded")) !== "true") await b.click();
    log(`secao-${s}`, await page.getByTestId(`secao-${s}-corpo`).innerText());
  }
  const ordemQ = await page.getByTestId("secao-quartos-corpo").locator('[data-testid="barra-quartos"], [data-testid="barra-banheiros"], [data-testid="faceta-exato"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")));
  log("secao-quartos.ordem", ordemQ);
  log("filtros.rodape", await page.getByTestId("aplicar-filtros").innerText());
});

test("sonda — nome acessível do botão Filtros com 1 e 2 filtros da folha", async ({ page }) => {
  for (const q of ["?nota=1", "?tipo=apartamento", "?tipo=apartamento&nota=1", "?pet=1", "?quartos=2", "?acess=elevador"]) {
    await abrir(page, 390, q);
    const b = page.getByTestId("pilula-mais");
    log(`aria ${q}`, { label: await b.getAttribute("aria-label"), n: await b.getAttribute("data-n"), url: page.url().replace(/^.*\/buscar/, "") });
  }
});
