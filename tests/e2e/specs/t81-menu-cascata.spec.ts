import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { abrirGrupo, abrirMenuUnico, gruposDoMenu, painelMenu } from "../fixtures/menu-unico";

/**
 * T81 — menus do painel. MENUS-5 (25/10) substituiu a cascata do usuário: fora do /admin, cada papel navega pelas
 * abas do topo (computador) e pela barra de baixo (celular), da mesma lista (config/abas-painel.ts), e a Conta abre no
 * avatar. A cascata continua só na barra da equipe (/admin), com subgrupos.
 * ASSERÇÕES ALTERADAS (E1427, menu único): no computador as abas do topo e o "Conta ▾" saíram — tudo está no ≡.
 */
const menu = (page: Page) => page.locator("aside").first().getByTestId("menu-cascata");

test.describe("T81 — dono (já anunciou)", () => {
  test.use({ storageState: authFile("proprietario") });

  test("grupos do dono no ≡; a subaba da tela atual acende; sem barra lateral", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await abrirMenuUnico(page, page.getByTestId("topo-dono"));
    expect((await gruposDoMenu(page)).slice(0, 4)).toEqual(["Início", "Meus imóveis", "Contratos e dinheiro", "Mensagens"]);
    await expect(page.getByTestId("abas-dono")).toHaveCount(0);
    await expect(page.getByTestId("barra-lateral")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await page.goto("/dashboard/garantias", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("subaba-dono-caucao")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("subaba-dono-caucao")).toHaveAttribute("aria-current", "page");
    await page.screenshot({ path: "tests/laboratorio/saida/t79-menu-dono-1440.png" });
  });

  test("Ferramentas: fora da Conta; o Início do dono leva a 'Todas as ferramentas'", async ({ page }) => {
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await abrirMenuUnico(page, page.getByTestId("topo-dono"));
    await expect(await abrirGrupo(page, "conta")).not.toContainText("Ferramentas");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("inicio-dono-todas-ferramentas")).toHaveAttribute("href", "/dashboard/ferramentas");
  });
});

test.describe("T81 — quem nunca anunciou", () => {
  test.use({ storageState: authFile("inquilino") });

  test("só os grupos do morador no ≡; nada do dono na Conta", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await abrirMenuUnico(page, page.getByTestId("topo-morador"));
    expect((await gruposDoMenu(page))[0]).toBe("Início");
    for (const g of ["imoveis", "dinheiro", "ferramentas"]) await expect(painelMenu(page).getByTestId(`menu-unico-grupo-${g}`)).toHaveCount(0);
    await expect(await abrirGrupo(page, "conta")).not.toContainText(/Ferramentas|Anunciar/);
    await page.screenshot({ path: "tests/laboratorio/saida/t79-menu-sem-imovel-1440.png" });
  });

  // Asserção alterada (E1404, 11/12): no celular o avatar do topo saiu; a Conta é a 6ª aba da barra de baixo e abre a tela Conta.
  test("celular: barra de baixo do morador e Conta na aba (sem gaveta)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    const barra = page.getByRole("navigation", { name: "Navegação principal" });
    await expect(barra.locator("a").first()).toHaveText("Início", { timeout: 30_000 });
    await expect(page.getByRole("button", { name: "Abrir menu", exact: true })).toHaveCount(0);
    await expect(page.getByTestId("topo-celular").getByRole("button", { name: "Abrir o menu", exact: true })).toBeVisible();
    await barra.getByRole("link", { name: /Conta$/ }).click();
    await expect(page).toHaveURL(/\/dashboard\/conta$/, { timeout: 30_000 });
    await expect(page.getByTestId("conta-menu")).toBeVisible();
    await page.screenshot({ path: "tests/laboratorio/saida/t79-menu-390.png" });
  });
});

test.describe("T81 — admin", () => {
  test.use({ storageState: authFile("admin") });

  test("Administração separada, em grupos com itens dentro (barra do ADMIN-1)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/admin/documentos", { waitUntil: "networkidle" });
    // ADMIN-1 (a2af79592, 25/10: "barra-alvo do admin em grupos", fonte única em config/menu-admin.ts): em /admin* a barra
    // mostra só o admin, em grupos. Antes: "Administração" › "Operação" › "Documentos" e "Dinheiro" › "Caixa dos Sócios".
    const grupo = menu(page).getByRole("button", { name: "Anúncios e pessoas" });
    await expect(grupo).toHaveAttribute("aria-expanded", "true");
    await expect(menu(page).getByRole("link", { name: "Documentos" })).toHaveAttribute("aria-current", "page");
    await menu(page).getByRole("button", { name: "Equipe" }).click();
    await expect(menu(page).getByRole("link", { name: "Caixa dos Sócios" })).toBeVisible();
    await page.screenshot({ path: "tests/laboratorio/saida/t79-menu-admin-1440.png" });
  });
});
