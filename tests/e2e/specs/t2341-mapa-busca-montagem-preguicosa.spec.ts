import { test, expect, type Page } from "@playwright/test";

/*
  T2341 — Mapa da /buscar com montagem preguiçosa (superfície 3, 06/12, comportamento declarado F1 e F6). Visitante.
    1. F1 (390 px, toque): com a vista do mapa fechada, nenhum mapa montado e o motor do mapa não carregado; a pílula
       "Mapa" abre a vista e só então o mapa monta.
    2. F1 (390 px): o botão "Lista" fecha a vista do mapa e desmonta o mapa. (F4, 06/12: no computador o mapa fica
       sempre à vista — lado a lado ou em tela inteira; ver t2342.)
    3. F6 (1280 px): aberta numa aba escondida, a página não monta o mapa (o quadro diz "Carregando o mapa…"); quando a
       aba aparece, o mapa monta.
*/
const MAPA = ".leaflet-container, .mapboxgl-map";
const montados = (page: Page) => page.locator(MAPA).count();
const motorCarregado = (page: Page) =>
  page.evaluate(() => typeof (window as unknown as { L?: unknown }).L !== "undefined" || typeof (window as unknown as { mapboxgl?: unknown }).mapboxgl !== "undefined");

test.describe("T2341 — mapa da /buscar só monta quando pedido e visto", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("F1 a 390 px: vista fechada não monta; a pílula Mapa abre e monta", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    // Asserção alterada (E1373, 09/12): abaixo do lg o mapa abre pela pílula flutuante "Mapa | N imóveis"; a pílula Mapa da fila é só do computador.
    await expect(page.getByTestId("pilula-mapa-flutuante")).toBeVisible({ timeout: 30_000 });
    await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    expect(await montados(page), "mapa montado com a vista fechada").toBe(0);
    expect(await motorCarregado(page), "motor do mapa carregado com a vista fechada").toBe(false);
    await page.getByTestId("pilula-mapa-flutuante").tap();
    await expect(page.locator(MAPA).first()).toBeAttached({ timeout: 30_000 });
    await ctx.close();
  });

  test("F1 a 390 px: o botão Lista fecha a vista do mapa e desmonta o mapa (F4: no computador o mapa está sempre à vista)", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    // Asserção alterada (E1373, 09/12): abaixo do lg o mapa abre pela pílula flutuante "Mapa | N imóveis"; a pílula Mapa da fila é só do computador.
    await page.getByTestId("pilula-mapa-flutuante").tap();
    await expect(page.locator(MAPA).first()).toBeAttached({ timeout: 30_000 });
    await page.getByTestId("botao-lista-mapa").tap();
    await expect(page.locator(MAPA)).toHaveCount(0);
    await ctx.close();
  });

  test("F6 a 1280 px: com a aba escondida o mapa não monta; monta quando a aba aparece", async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __abaEscondida: boolean };
      w.__abaEscondida = true;
      Object.defineProperty(document, "hidden", { configurable: true, get: () => w.__abaEscondida });
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (w.__abaEscondida ? "hidden" : "visible") });
    });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("busca-mapa")).toBeAttached({ timeout: 30_000 });
    await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    await page.waitForTimeout(1_000);
    expect(await montados(page), "mapa montado com a aba escondida").toBe(0);
    expect(await motorCarregado(page), "motor do mapa carregado com a aba escondida").toBe(false);
    await expect(page.getByTestId("busca-mapa").getByTestId("mapa-carregando-modulo")).toContainText("Carregando o mapa");
    await page.evaluate(() => {
      (window as unknown as { __abaEscondida: boolean }).__abaEscondida = false;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(page.locator(MAPA).first()).toBeAttached({ timeout: 30_000 });
  });
});
