import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";

/*
  T2494 — E1488 (definição do coordenador, 14/12): no computador, com sessão, a faixa do topo tem o logótipo, as 5 abas
  de trabalho do papel ativo, a busca, o sino, a foto e o ≡. As travas:
  1. as abas do topo no computador são iguais, em nome e ordem, às da barra de baixo do celular (mesma sessão);
  2. a 1280, com sessão de morador, a aba Pedidos aparece e leva a Meus pedidos (/dashboard/pedidos);
  3. a 1024, nada se encavala e a busca aparece como ícone;
  4. abaixo de 1024 a faixa fica a v3.1 (sem abas); sem sessão, a faixa pública fica igual à de hoje.
  O avaliador (parceiro) não tem conta no laboratório: a lista dele é trancada no teste unitário (e1488-faixa-abas).
*/

const semNumeros = (s: string) => s.replace(/\d+/g, "").replace(/\s+/g, " ").trim();

async function abasDaFaixa(p: Page): Promise<string[]> {
  const abas = p.getByTestId("mu-faixa").getByTestId("mu-faixa-aba");
  await expect(abas.first()).toBeVisible({ timeout: 30_000 });
  return (await abas.allInnerTexts()).map(semNumeros);
}

async function abasDaBarra(p: Page): Promise<string[]> {
  const abas = p.locator('[data-testid="mu-barra"]:visible [data-testid="mu-aba"]');
  await expect(abas.first()).toBeVisible({ timeout: 30_000 });
  return (await abas.allInnerTexts()).map(semNumeros);
}

type Caixa = { x: number; y: number; width: number; height: number };
const encavalam = (a: Caixa, b: Caixa) => a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;

for (const papel of ["inquilino", "proprietario", "admin"] as const) {
  test.describe(`T2494 — E1488 as abas de trabalho na faixa do computador (${papel})`, () => {
    test.use({ storageState: authFile(papel) });

    for (const tela of ["/dashboard", "/buscar"]) {
      test(`${tela}: as abas do topo (1280) são as da barra de baixo (390), em nome e ordem`, async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(tela, { waitUntil: "domcontentloaded" });
        const naBarra = await abasDaBarra(page);
        expect(naBarra).toHaveLength(5);
        await expect(page.getByTestId("mu-faixa").getByTestId("mu-faixa-abas"), "a 390 a faixa fica a v3.1, sem abas").toBeHidden();
        await page.setViewportSize({ width: 1280, height: 900 });
        expect(await abasDaFaixa(page), "o topo do computador = a barra do celular").toEqual(naBarra);
        await expect(page.getByTestId("mu-busca"), "a 1280, a caixa de busca").toBeVisible();
        await expect(page.getByTestId("mu-busca-icone")).toBeHidden();
        await expect(page.getByTestId("mu-faixa").getByRole("link", { name: /^(Imóveis|Para proprietários|Empresas|Para avaliadores)$/ }), "nenhum link público na faixa com sessão").toHaveCount(0);
      });
    }

    test("a 1024 nada se encavala na faixa e a busca é um ícone", async ({ page }) => {
      await page.setViewportSize({ width: 1024, height: 768 });
      await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
      const faixa = page.getByTestId("mu-faixa");
      await expect(faixa.getByTestId("mu-faixa-aba")).toHaveCount(5, { timeout: 30_000 });
      await expect(page.getByTestId("mu-busca-icone")).toBeVisible();
      await expect(page.getByTestId("mu-busca")).toBeHidden();
      const pecas = [faixa.getByTestId("mu-logo"), ...(await faixa.getByTestId("mu-faixa-aba").all()), page.getByTestId("mu-busca-icone"), faixa.getByTestId("sino-faixa"), faixa.getByTestId("mu-foto"), faixa.getByTestId("mu-abrir-menu")];
      const caixas: Caixa[] = [];
      for (const p of pecas) {
        await expect(p).toBeVisible();
        caixas.push((await p.boundingBox())!);
      }
      const caixaFaixa = (await faixa.boundingBox())!;
      for (let i = 0; i < caixas.length; i++) {
        expect(caixas[i].x, `peça ${i} dentro da faixa (esquerda)`).toBeGreaterThanOrEqual(caixaFaixa.x);
        expect(caixas[i].x + caixas[i].width, `peça ${i} dentro da faixa (direita)`).toBeLessThanOrEqual(caixaFaixa.x + caixaFaixa.width + 0.5);
        for (let j = i + 1; j < caixas.length; j++) expect(encavalam(caixas[i], caixas[j]), `peças ${i} e ${j} não se encavalam`).toBe(false);
      }
      for (const aba of await faixa.getByTestId("mu-faixa-aba").all()) {
        expect(await aba.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), "o nome da aba não é cortado").toBe(true);
        expect((await aba.boundingBox())!.height, "o nome da aba fica numa linha").toBeLessThanOrEqual(caixaFaixa.height);
      }
    });
  });
}

test.describe("T2494 — E1488 morador a 1280: a aba Pedidos leva a Meus pedidos", () => {
  test.use({ storageState: authFile("inquilino") });
  test("Pedidos está no topo e abre /dashboard/pedidos", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    const pedidos = page.getByTestId("mu-faixa").getByTestId("mu-faixa-aba").filter({ hasText: /^Pedidos/ });
    await expect(pedidos).toBeVisible({ timeout: 30_000 });
    await expect(pedidos).toHaveAttribute("href", "/dashboard/pedidos");
    await pedidos.click();
    await expect(page).toHaveURL(/\/dashboard\/pedidos\/?$/, { timeout: 30_000 });
    await expect(page.getByRole("heading", { level: 1, name: "Pedidos de moradia" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("mu-faixa").getByTestId("mu-faixa-aba").filter({ hasText: /^Pedidos/ })).toHaveAttribute("aria-current", "page");
  });
});

test.describe("T2494 — E1488 sem sessão a faixa pública fica igual", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  for (const largura of [1024, 1280]) {
    test(`${largura} px: o cabeçalho público de hoje, sem as abas de trabalho`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto("/buscar", { waitUntil: "domcontentloaded" });
      for (const nome of ["Imóveis", "Para proprietários", "Empresas", "Para avaliadores", "Fale com a Viva"]) {
        await expect(page.getByTestId("topo-publico").getByRole("link", { name: nome, exact: true }).first(), `${nome} no cabeçalho público`).toBeVisible({ timeout: 30_000 });
      }
      await expect(page.getByTestId("mu-faixa-aba")).toHaveCount(0);
    });
  }
});
