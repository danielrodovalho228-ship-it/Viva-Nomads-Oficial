import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { abrirMenu, fotoDaFaixa, painelDoMenu } from "../fixtures/menu-unico";

/*
  T2493 — E1487 (coordenador, 14/12, "Definindo o destino dos itens do menu"; v3.1, igual nas duas superfícies).
  As travas da mordida:
  1. os mesmos itens, na mesma ordem, a 390 e a 1280 (da mesma lista);
  2. o painel abre pela DIREITA a 390 e a 1280 (o MenuCascata não aparece fora do /admin);
  3. nenhum destino do menu com ?modo=; no topo, um "Início" único;
  4. a foto da faixa e o cartão "Ver perfil" levam ao MESMO endereço (/dashboard/conta/perfil), que abre com o bloco
     "Como os outros veem você"; /dashboard/conta/perfil-publico leva ao Perfil com esse bloco;
  5. abrir um grupo fecha o anterior.
*/

async function itensDoMenu(p: Page): Promise<string[]> {
  const painel = await abrirMenu(p);
  return painel.locator('[data-testid="mu-lista"] > li > :first-child').evaluateAll((els) => els.map((e) => (e.textContent ?? "").replace(/\d+/g, "").trim()));
}

async function enderecos(p: Page): Promise<string[]> {
  const painel = painelDoMenu(p);
  const hrefs = await painel.locator("[data-href]").evaluateAll((els) => els.map((e) => e.getAttribute("data-href")!));
  for (const g of await painel.locator('[data-testid^="mu-grupo-"]').all()) {
    await g.click();
    hrefs.push(...(await painel.locator('[data-testid="mu-folha"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-href")!))));
  }
  return hrefs;
}

for (const papel of ["proprietario", "inquilino"] as const) {
  test.describe(`T2493 — E1487 o menu v3.1 nas duas larguras (${papel})`, () => {
    test.use({ storageState: authFile(papel) });

    test("mesmos itens e ordem a 390 e 1280; painel pela direita; sem ?modo=; Início único", async ({ page }) => {
      const porLargura: Record<number, string[]> = {};
      for (const largura of [390, 1280]) {
        await page.setViewportSize({ width: largura, height: 900 });
        await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
        await expect(page.getByTestId("mu-faixa")).toBeVisible({ timeout: 30_000 });
        await expect(page.locator('[data-testid="barra-lateral"]:visible, [data-testid="menu-cascata"]:visible')).toHaveCount(0);
        porLargura[largura] = await itensDoMenu(page);
        const caixa = await painelDoMenu(page).boundingBox();
        expect(caixa, "o painel está à vista").not.toBeNull();
        expect(Math.round(caixa!.x + caixa!.width), `a ${largura} px o painel encosta à direita`).toBe(largura);
        expect(caixa!.x, `a ${largura} px o painel não começa à esquerda`).toBeGreaterThan(0);
        expect(porLargura[largura][0]).toBe("Início");
        expect(porLargura[largura].filter((r) => r === "Início")).toHaveLength(1);
        expect(porLargura[largura]).not.toContain("Ferramentas do morador");
        expect(porLargura[largura]).not.toContain("Ferramentas do proprietário");
        expect(porLargura[largura].slice(-3)).toEqual(["Conta", "Ajuda", "Sair"]);
        const comModo = (await enderecos(page)).filter((h) => /[?&]modo=/.test(h));
        expect(comModo, "nenhum item com ?modo=").toEqual([]);
      }
      expect(porLargura[1280], "a mesma lista, na mesma ordem, nas duas larguras").toEqual(porLargura[390]);
    });

    test("abrir um grupo fecha o anterior", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
      const painel = await abrirMenu(page);
      await painel.getByTestId("mu-grupo-moradia").click();
      await expect(painel.getByTestId("mu-filhos-moradia")).toBeVisible();
      await painel.getByTestId("mu-grupo-conta").click();
      await expect(painel.getByTestId("mu-filhos-conta")).toBeVisible();
      await expect(painel.getByTestId("mu-filhos-moradia")).toHaveCount(0);
    });

    test("a foto e o 'Ver perfil' levam ao mesmo Perfil, que abre com 'Como os outros veem você'", async ({ page }) => {
      for (const largura of [390, 1280]) {
        await page.setViewportSize({ width: largura, height: 900 });
        await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
        await expect(page.getByTestId("mu-faixa")).toBeVisible({ timeout: 30_000 });
        const foto = await fotoDaFaixa(page).getAttribute("href");
        await abrirMenu(page);
        const cartao = painelDoMenu(page).getByTestId("mu-cartao-perfil");
        await expect(cartao).toContainText("Ver perfil");
        expect(await cartao.getAttribute("href"), "o mesmo destino da foto").toBe(foto);
        expect(foto).toBe("/dashboard/conta/perfil");
        await cartao.click();
        await expect(page).toHaveURL(/\/dashboard\/conta\/perfil\/?(#.*)?$/, { timeout: 30_000 });
        const bloco = page.getByTestId("perfil-como-te-veem");
        await expect(bloco).toBeVisible({ timeout: 30_000 });
        await expect(bloco.getByRole("heading", { name: "Como os outros veem você" })).toBeVisible();
        const yBloco = (await bloco.boundingBox())!.y;
        const yEdicao = (await page.getByTestId("perfil-tela").boundingBox())!.y;
        expect(yEdicao, "a edição vem por baixo do bloco").toBeGreaterThan(yBloco);
      }
    });

    test("/dashboard/conta/perfil-publico leva ao Perfil com o bloco 'Como os outros veem você'", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto("/dashboard/conta/perfil-publico", { waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(/\/dashboard\/conta\/perfil#como-os-outros-veem$/, { timeout: 30_000 });
      await expect(page.getByTestId("perfil-como-te-veem")).toBeVisible({ timeout: 30_000 });
    });
  });
}
