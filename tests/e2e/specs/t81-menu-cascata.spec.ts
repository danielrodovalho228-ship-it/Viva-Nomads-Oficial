import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { abrirConta, abrirMenu, barraDeBaixo, barraDoPapel, faixa, painelDoMenu } from "../fixtures/menu-unico";

/**
 * T81 — menus do painel. MENUS-5 (25/10) substituiu a cascata do usuário: fora do /admin, cada papel navega pelas
 * abas do topo (computador) e pela barra de baixo (celular), da mesma lista (config/abas-painel.ts), e a Conta abre no
 * avatar. A cascata continua só na barra da equipe (/admin), com subgrupos.
 * Asserção alterada (E1427, menu único, Daniel 11/12): o topo de abas e o avatar da Conta saíram (e a aba Conta do E1404
 * no celular). Fora do /admin, em todas as larguras, a faixa e o ≡ (grupos de trabalho, Conta, Ajuda, Sair); a barra de
 * baixo (no DOM também no computador, escondida) tem as 5 abas do papel e diz a aba acesa; as subabas ficam na página.
 */
const menu = (page: Page) => page.locator("aside").first().getByTestId("menu-cascata");

test.describe("T81 — dono (já anunciou)", () => {
  test.use({ storageState: authFile("proprietario") });

  test("a faixa e as abas do dono; a aba e a subaba da tela atual acendem; sem barra lateral", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    // Asserção alterada (E1427, menu único, Daniel 11/12): antes, o topo de abas do dono (abas-dono, aba-dono-contratos).
    // Agora a faixa em cima, e as 5 abas e a acesa na barra do papel (no DOM, escondida no computador).
    await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
    // Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026).
    // ASSERÇÃO ALTERADA (E1488, coordenador 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu)
    await expect(barraDoPapel(page).locator("[data-rotulo]")).toHaveText(["Início", "Anúncios", "Interessados", "Contratos", "Mensagens"], { timeout: 30_000 });
    await expect(page.getByTestId("barra-lateral")).toHaveCount(0);
    await page.goto("/dashboard/garantias", { waitUntil: "domcontentloaded" });
    await expect(barraDoPapel(page).locator('a[aria-current="page"] [data-rotulo]')).toHaveText("Contratos", { timeout: 30_000 });
    await expect(page.getByTestId("subaba-dono-caucao")).toHaveAttribute("aria-current", "page");
    await page.screenshot({ path: "tests/laboratorio/saida/t79-menu-dono-1440.png" });
  });

  test("Ferramentas: fora da Conta; o Início do dono leva a 'Todas as ferramentas'", async ({ page }) => {
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    // Asserção alterada (E1427, menu único, Daniel 11/12): antes, o menu da Conta no avatar sem "Ferramentas". Agora a Conta
    // é um grupo do ≡ (sem Ferramentas) e Ferramentas é um grupo de trabalho próprio.
    const conta = await abrirConta(page);
    await expect(conta).not.toContainText("Ferramentas");
    // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): o grupo "Ferramentas" → "Ferramentas do
    // proprietário" (o nome do mockup); continua fora da Conta.
    // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12): o grupo das ferramentas chama-se "Mensagens e Ferramentas".
    await expect(painelDoMenu(page).getByTestId("mu-grupo-mensagens-ferramentas")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("inicio-dono-todas-ferramentas")).toHaveAttribute("href", "/dashboard/ferramentas");
  });
});

test.describe("T81 — quem nunca anunciou", () => {
  test.use({ storageState: authFile("inquilino") });

  test("só as abas do morador; nada do dono na Conta", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    // Asserção alterada (E1427, menu único, Daniel 11/12): antes, as abas do topo do morador e o menu da Conta no avatar.
    // Agora as abas da barra do papel e a Conta dentro do ≡ (sem nada do dono; sem grupo Ferramentas no menu).
    const abas = barraDoPapel(page).locator("[data-rotulo]");
    await expect(abas.first()).toHaveText("Início", { timeout: 30_000 });
    // Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026).
    for (const r of ["Anúncios", "Meus imóveis", "Interessados", "Ferramentas"]) /* ASSERÇÃO ALTERADA (E1488, coordenador 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu) */ await expect(abas.filter({ hasText: r })).toHaveCount(0);
    const conta = await abrirConta(page);
    await expect(conta).not.toContainText(/Ferramentas|Anunciar/);
    // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): antes, quem nunca anunciou não via o
    // grupo Ferramentas. Agora os dois grupos de ferramentas vivem juntos para toda a conta (caiu o "Ver como", como no
    // aplicativo deles); "nada do dono" prova-se nos itens que só o dono tem: Meus imóveis e Editar anúncio ficam fora.
    const painel = painelDoMenu(page);
    // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12): só os grupos dos papéis da conta; quem nunca anunciou não vê Meus imóveis
    // nem Contratos e dinheiro (e nenhum destino só do dono).
    await expect(painel.getByTestId("mu-grupo-moradia")).toBeVisible();
    await expect(painel.getByTestId("mu-grupo-mensagens-ferramentas")).toBeVisible();
    await expect(painel.getByTestId("mu-grupo-imoveis")).toHaveCount(0);
    await expect(painel.getByTestId("mu-grupo-dinheiro")).toHaveCount(0);
    for (const h of ["/dashboard/imoveis"]) await expect(painel.locator(`[data-href="${h}"]`)).toHaveCount(0);
    await expect(painel.locator('[data-href$="/editar"]')).toHaveCount(0);
    await page.screenshot({ path: "tests/laboratorio/saida/t79-menu-sem-imovel-1440.png" });
  });

  // Asserção alterada (E1404, 11/12): no celular o avatar do topo saiu; a Conta era a 6ª aba da barra de baixo.
  // Asserção alterada (E1427, menu único, Daniel 11/12): a aba Conta saiu; a Conta mora no ≡ da faixa, que abre o painel
  // pela direita (não a antiga gaveta da equipe); a barra de baixo fica com os 5 botões de trabalho.
  test("celular: barra de baixo do morador sem Conta; a Conta no ≡ da faixa (painel pela direita)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    const barra = page.getByRole("navigation", { name: "Navegação principal" });
    await expect(barraDeBaixo(page).locator("[data-rotulo]").first()).toHaveText("Início", { timeout: 30_000 });
    await expect(barra.getByRole("link", { name: /Conta$/ })).toHaveCount(0);
    await expect(page.locator("aside").first().getByTestId("menu-cascata")).toHaveCount(0);
    const painel = await abrirMenu(page);
    await expect(painel.getByTestId("mu-grupo-conta")).toBeVisible();
    const caixa = (await painel.boundingBox())!;
    expect(Math.round(caixa.x + caixa.width), "o painel encosta à direita").toBe(390);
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
