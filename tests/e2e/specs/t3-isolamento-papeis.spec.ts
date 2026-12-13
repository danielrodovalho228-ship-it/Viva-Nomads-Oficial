import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";

/**
 * (Lab 36acdb3: as 3 falhas eram timeout de 45 s/240 s em goto("/dashboard", networkidle) — o painel
 * mantém conexões abertas e a rede nunca "silencia". Troca: domcontentloaded + espera explícita do menu.)
 *
 * T3 — ISOLAMENTO DE PAPÉIS E PÁGINAS INTERNAS (@criticos).
 * Não-admin não vê nem alcança área de admin; páginas internas (deck dos sócios)
 * ficam atrás do código dos sócios (porta única, SEM exceção para admin) +
 * noindex. Menu do proprietário (cascata, conta única — ordem 9f3085d8): os grupos
 * na ordem, e cada item, com todos os grupos abertos, abrindo DENTRO da casca.
 */

// ASSERÇÃO ALTERADA (E1427, menu único): o dono navega pelo ≡ do menu único (lib/menu-unico/menu-unico.ts); as abas do topo
// saíram. Os grupos de trabalho do dono, na ordem; cada destino abre dentro da casca.
const PUBLICAS_FORA_DA_CASCA = ["/buscar", "/pedidos/novo"];
const ASSISTENTE_FORA_DA_CASCA = ["/dashboard/imoveis/novo"];
const OWNER_MENU = ["Início", "Meus imóveis", "Contratos e dinheiro", "Mensagens"];
const painel = (page: Page) => page.locator("[data-testid='menu-unico-painel']:visible");
async function abrirMenu(page: Page) {
  await page.getByTestId("topo-dono").getByTestId("abrir-menu-unico").click();
  await expect(painel(page)).toBeVisible();
}

// E595/E596 (05/11): /socios e /decisao foram eliminadas (o acesso direto redireciona — t908).
const PAGINAS_INTERNAS = ["/simulacao", "/roi", "/modelodenegocio"];

test.describe("T3 — Não-admin (proprietário) @criticos", () => {
  test.use({ storageState: authFile("proprietario") });

  test("itens Admin/Moderar ausentes do DOM e rota /admin bloqueada", async ({ page }) => {
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    const topo = page.getByTestId("topo-dono");
    await expect(topo).toBeVisible(); // o menu carregou (sem isso, "não contém" passaria no vazio)
    await expect(topo).not.toContainText(/Admin|Moderar/);
    await abrirMenu(page);
    await expect(painel(page)).not.toContainText(/Admin|Moderar|Área da equipe/);
    // Não-admin recebe 404 de verdade (a área de admin não revela que existe): sem redirect, a URL fica em /admin.
    const resposta = await page.goto("/admin", { waitUntil: "domcontentloaded" });
    expect(resposta?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Administração" })).toHaveCount(0);
  });

  test("páginas internas pedem o código dos sócios (redirect)", async ({ page }) => {
    for (const rota of PAGINAS_INTERNAS) {
      await page.goto(rota, { waitUntil: "domcontentloaded" });
      await expect(page, `esperava redirect fora de ${rota}`).not.toHaveURL(new RegExp(`${rota}$`));
      const url = new URL(page.url());
      expect(url.pathname).toBe("/acesso-socios");
      expect(url.searchParams.get("next")).toBe(rota);
    }
  });

  test("menu do proprietário: os grupos do ≡, na ordem (E1427)", async ({ page }) => {
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("topo-dono")).toBeVisible({ timeout: 30_000 });
    await abrirMenu(page);
    const nomes = await painel(page).getByTestId("menu-unico-trabalho").locator(":scope > li > * span.block.font-semibold").allTextContents();
    expect(nomes.slice(0, OWNER_MENU.length)).toEqual(OWNER_MENU);
  });

  test("cada destino do menu do dono abre dentro da casca (topo presente)", async ({ page }) => {
    test.setTimeout(240_000);
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("topo-dono")).toBeVisible({ timeout: 30_000 });
    await abrirMenu(page);
    const p = painel(page);
    const hrefs = new Set<string>(await p.locator("[data-testid='menu-unico-item']").evaluateAll((as) => as.map((a) => a.getAttribute("href")!)));
    // Os grupos do dono (o acordeão abre um de cada vez).
    for (const g of ["imoveis", "dinheiro", "ferramentas"]) {
      await p.getByTestId(`menu-unico-grupo-${g}`).click();
      for (const h of await p.getByTestId(`menu-unico-filhos-${g}`).locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href")!))) hrefs.add(h);
    }
    expect(hrefs.size).toBeGreaterThanOrEqual(7);
    // Páginas públicas (fora da casca), como /buscar e /pedidos/novo, não contam.
    for (const href of [...hrefs].filter((h) => !PUBLICAS_FORA_DA_CASCA.includes(h))) {
      await page.goto(href, { waitUntil: "domcontentloaded" });
      // E1427: "Anunciar outro imóvel" leva ao assistente de cadastro, que tem moldura própria (E89), não a casca.
      if (ASSISTENTE_FORA_DA_CASCA.includes(href)) {
        await expect(page.getByTestId("moldura-assistente"), `moldura do assistente ausente em ${href}`).toBeVisible();
        continue;
      }
      await expect(page.locator("[data-testid^='topo-']:visible").first(), `casca ausente em ${href}`).toBeVisible();
    }
  });
});

test.describe("T3 — Internas: só com o código, e noindex @criticos", () => {
  test.use({ storageState: authFile("admin") });

  test("admin sem o código também é barrado (porta única)", async ({ page }) => {
    await page.goto("/simulacao", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/acesso-socios\?next=%2Fsimulacao/);
  });

  test("com o código dos sócios, as internas abrem e são noindex", async ({ page }) => {
    const codigo = process.env.SOCIOS_ACCESS_CODE;
    test.skip(!codigo, "SOCIOS_ACCESS_CODE não definido neste ambiente");
    await page.goto("/acesso-socios?next=%2Fsimulacao", { waitUntil: "domcontentloaded" });
    await page.locator('input[name="codigo"]').fill(codigo!);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/simulacao$/);
    for (const rota of PAGINAS_INTERNAS) {
      const resp = await page.goto(rota, { waitUntil: "domcontentloaded" });
      await expect(page, `com o código deveria abrir ${rota}`).toHaveURL(new RegExp(`${rota}$`));
      // noindex vem do metadata da página e/ou do header X-Robots-Tag (proxy).
      const meta = await page.locator('meta[name="robots"]').getAttribute("content").catch(() => null);
      const header = resp?.headers()["x-robots-tag"] ?? "";
      expect(`${meta ?? ""} ${header}`.toLowerCase(), `noindex ausente em ${rota}`).toContain("noindex");
    }
  });
});
