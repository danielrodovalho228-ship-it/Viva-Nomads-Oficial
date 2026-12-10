import { test, expect } from "@playwright/test";
import { opcaoDaFolha } from "../fixtures/busca-folha";

/**
 * T7 — FLUXO PÚBLICO (anônimo) + robots.txt/sitemap corretos.
 */
test.describe("T7 — Fluxo público", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("/home carrega com hero e busca", async ({ page }) => {
    await page.goto("/home", { waitUntil: "networkidle" });
    await expect(page.locator("h1").first()).toBeVisible();
    // Há um campo de busca (input) ou CTA de busca no topo.
    const temBusca =
      (await page.locator('input[type="search"], input[placeholder*="idade" i], input[placeholder*="uscar" i]').count()) > 0 ||
      (await page.getByRole("link", { name: /buscar|explorar/i }).count()) > 0;
    expect(temBusca).toBeTruthy();
  });

  test("/buscar com filtro na URL mostra a pílula ativa e o filtro marcado na folha", async ({ page }) => {
    // E82-A: sem chips nem "Limpar filtros" na página — o orçamento vira o valor da pílula "Preço" e
    // `pronto=1` ("Pronto para Morar") aparece marcado na folha de filtros.
    await page.goto("/buscar?pronto=1&orcamento=3500", { waitUntil: "networkidle" });
    // Asserção alterada (E1390, 10/12): a pílula Preço saiu — o orçamento aparece na linha de resumo da barra.
    await expect(page.getByTestId("barra-resumo")).toContainText("Até R$ 3.500");
    // Asserção alterada (E1390, 10/12): "Pronto para Morar" é caixa de marcar na seção "Só na Viva" (fechada ao abrir).
    await opcaoDaFolha(page, "faceta-pronto");
    await expect(page.getByRole("dialog", { name: "Filtros" }).getByTestId("faceta-pronto")).toBeChecked();
  });

  test("página de imóvel exibe preço e (quando houver) selo Pronto para Morar", async ({ page }) => {
    await page.goto("/imoveis/ube-001", { waitUntil: "networkidle" });
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator("body")).toContainText(/R\$\s?\d/); // preço
  });

  test("/api/health público não lista as integrações", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json).not.toHaveProperty("integrations");
  });

  test("robots.txt libera o público e bloqueia internas, sem 'Disallow: /' global", async ({ request }) => {
    const res = await request.get("/robots.txt");
    expect(res.status()).toBe(200);
    const txt = await res.text();
    expect(txt).toMatch(/Disallow:\s*\/dashboard/);
    expect(txt).toMatch(/Disallow:\s*\/simulacao/);
    // NUNCA um bloqueio global do site inteiro.
    const linhasGlobais = txt
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => /^Disallow:\s*\/$/.test(l));
    expect(linhasGlobais, "robots.txt não pode ter 'Disallow: /' global").toHaveLength(0);
    expect(txt).toMatch(/Sitemap:\s*https?:\/\/\S+\/sitemap\.xml/i);
  });

  test("sitemap.xml acessível com URLs públicas", async ({ request }) => {
    const res = await request.get("/sitemap.xml");
    expect(res.status()).toBe(200);
    const xml = await res.text();
    expect(xml).toContain("<urlset");
    expect(xml).toMatch(/<loc>https?:\/\/\S+\/buscar<\/loc>/);
  });
});
