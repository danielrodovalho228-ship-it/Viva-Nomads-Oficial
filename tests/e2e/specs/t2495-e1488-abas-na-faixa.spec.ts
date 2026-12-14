import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";

/*
  T2495 — E1488 (definição do coordenador, 14/12): no computador, com sessão, a faixa do topo tem o logótipo, as 5 abas
  de trabalho do papel ativo, a busca, o sino, a foto e o ≡. As travas:
  1. as abas do topo no computador são iguais, em nome e ordem, às da barra de baixo do celular (mesma sessão);
  2. a 1280, com sessão de morador, a aba Pedidos aparece e leva a Meus pedidos (/dashboard/pedidos);
  3. a 1024, nada se encavala e a busca aparece como ícone;
  4. abaixo de 1024 a faixa fica a v3.1 (sem abas); sem sessão, a faixa pública fica igual à de hoje.
  E1489 (emenda do Daniel; precisões do coordenador): onde a página tem a sua busca, a busca da faixa (caixa a 1280,
  ícone a 1024) não aparece — na página principal, na /buscar e na Central de ajuda (o hub /ajuda, por decisão do
  Gerente E1489-1, e as páginas de tema, com "Buscar nas perguntas frequentes"). Numa página sem busca própria (Mensagens) a busca da faixa aparece. A aba Buscar
  aparece em todas, acesa só em /buscar. Nenhuma página do inventário (busca-propria-lista.ts) tem dois campos de busca.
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
  // Na /buscar (página pública) a barra nasce na versão de visitante ("Entrar") até a sessão chegar: espera a barra do
  // papel, sem o "Entrar", antes de a ler (laboratório de fbc25b591: lida cedo demais, 6 itens com "Entrar").
  await expect.poll(async () => (await abas.allInnerTexts()).map(semNumeros).includes("Entrar"), { timeout: 30_000 }).toBe(false);
  return (await abas.allInnerTexts()).map(semNumeros);
}

type Caixa = { x: number; y: number; width: number; height: number };
const encavalam = (a: Caixa, b: Caixa) => a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;

for (const papel of ["inquilino", "proprietario", "admin"] as const) {
  test.describe(`T2495 — E1488 as abas de trabalho na faixa do computador (${papel})`, () => {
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
        // ASSERÇÃO ALTERADA (E1489): a /buscar tem a sua barra, por isso a faixa fica sem a caixa; o /dashboard mostra-a.
        if (tela === "/buscar") await expect(page.getByTestId("mu-busca"), "a /buscar tem busca própria: sem a caixa da faixa").toHaveCount(0);
        else await expect(page.getByTestId("mu-busca"), "a 1280, a caixa de busca").toBeVisible();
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

test.describe("T2495 — E1488 morador a 1280: a aba Pedidos leva a Meus pedidos", () => {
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

// E1489: um campo de busca visível = o formulário de busca, o campo de pesquisa ou a barra da /buscar (fora da faixa).
const CAMPOS_DE_BUSCA = 'main [role="search"]:visible, main input[type="search"]:visible, [data-testid="barra-busca"]:visible';

test.describe("T2495 — E1489 páginas com busca própria: a faixa sem a sua busca, a aba Buscar em todas", () => {
  test.use({ storageState: authFile("inquilino") });
  const PAGINAS = [
    { url: "/", nome: "página principal", campo: "busca-principal" },
    { url: "/buscar", nome: "/buscar", campo: "barra-busca" },
    { url: "/ajuda/morador", nome: "Central de ajuda (tema)", campo: null },
  ];
  for (const pg of PAGINAS) {
    for (const largura of [1280, 1024]) {
      test(`${pg.nome} a ${largura}: sem a busca da faixa, um campo de busca só, a aba Buscar ${pg.url === "/buscar" ? "acesa" : "apagada"}`, async ({ page }) => {
        await page.setViewportSize({ width: largura, height: 900 });
        await page.goto(pg.url, { waitUntil: "domcontentloaded" });
        const faixa = page.getByTestId("mu-faixa");
        await expect(faixa.getByTestId("mu-faixa-aba")).toHaveCount(5, { timeout: 30_000 });
        if (pg.campo) await expect(page.getByTestId(pg.campo).first()).toBeVisible({ timeout: 30_000 });
        else await expect(page.getByRole("searchbox", { name: "Buscar nas perguntas frequentes" })).toBeVisible({ timeout: 30_000 });
        await expect(page.getByTestId("mu-busca"), "sem a caixa da faixa").toHaveCount(0);
        await expect(page.getByTestId("mu-busca-icone"), "sem o ícone da faixa").toHaveCount(0);
        for (const id of ["mu-logo", "sino-faixa", "mu-foto", "mu-abrir-menu"]) await expect(faixa.getByTestId(id), id).toBeVisible();
        const buscar = faixa.getByTestId("mu-faixa-aba").filter({ hasText: /^Buscar/ });
        await expect(buscar, "a aba Buscar fica").toBeVisible();
        if (pg.url === "/buscar") await expect(buscar).toHaveAttribute("aria-current", "page");
        else await expect(buscar).not.toHaveAttribute("aria-current", "page");
        expect(await page.locator(CAMPOS_DE_BUSCA).count(), "um campo de busca só na página").toBe(1);
      });
    }
  }

  // E1489-1 (decisão do Gerente, 14/12): o hub da Central de ajuda declara busca própria — sem a busca da faixa.
  for (const largura of [1280, 1024]) {
    test(`Central de ajuda (hub /ajuda) a ${largura}: sem a busca da faixa, a aba Buscar apagada`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto("/ajuda", { waitUntil: "domcontentloaded" });
      const faixa = page.getByTestId("mu-faixa");
      await expect(faixa.getByTestId("mu-faixa-aba")).toHaveCount(5, { timeout: 30_000 });
      await expect(page.getByTestId("ajuda-hub")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId("mu-busca"), "sem a caixa da faixa").toHaveCount(0);
      await expect(page.getByTestId("mu-busca-icone"), "sem o ícone da faixa").toHaveCount(0);
      const buscar = faixa.getByTestId("mu-faixa-aba").filter({ hasText: /^Buscar/ });
      await expect(buscar).toBeVisible();
      await expect(buscar).not.toHaveAttribute("aria-current", "page");
      expect(await page.locator(CAMPOS_DE_BUSCA).count(), "nunca dois campos de busca").toBeLessThanOrEqual(1);
    });
  }

  for (const largura of [1280, 1024]) {
    test(`Mensagens (sem busca própria) a ${largura}: a busca da faixa aparece`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto("/dashboard/mensagens", { waitUntil: "domcontentloaded" });
      const faixa = page.getByTestId("mu-faixa");
      await expect(faixa.getByTestId("mu-faixa-aba")).toHaveCount(5, { timeout: 30_000 });
      await expect(page.getByTestId(largura >= 1280 ? "mu-busca" : "mu-busca-icone")).toBeVisible();
      await expect(faixa.getByTestId("mu-faixa-aba").filter({ hasText: /^Buscar/ })).not.toHaveAttribute("aria-current", "page");
    });
  }

  // B2 (mordida da Pista 3, 14/12): a declaração sai quando a página sai. Da /buscar (busca própria) para Mensagens por
  // clique (navegação do cliente, sem recarregar), a busca da faixa volta.
  test("da /buscar a Mensagens pela aba, sem recarregar: a busca da faixa volta", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    const faixa = page.getByTestId("mu-faixa");
    await expect(faixa.getByTestId("mu-faixa-aba")).toHaveCount(5, { timeout: 30_000 });
    await expect(page.getByTestId("barra-busca")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("mu-busca")).toHaveCount(0);
    await faixa.getByTestId("mu-faixa-aba").filter({ hasText: /^Mensagens/ }).click();
    await expect(page).toHaveURL(/\/dashboard\/mensagens\/?$/, { timeout: 30_000 });
    await expect(page.getByTestId("mu-busca"), "a busca da faixa volta em Mensagens").toBeVisible({ timeout: 30_000 });
  });

  test("/dashboard/avaliacoes (busca própria): a faixa sem a sua busca, um campo só", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/dashboard/avaliacoes?aba=recebidas", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("mu-faixa").getByTestId("mu-faixa-aba")).toHaveCount(5, { timeout: 30_000 });
    await expect(page.getByRole("textbox", { name: "Buscar avaliações" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("mu-busca")).toHaveCount(0);
    expect(await page.locator(CAMPOS_DE_BUSCA).count()).toBe(1);
  });
});

test.describe("T2495 — E1489 proprietário: Meus imóveis tem busca própria", () => {
  test.use({ storageState: authFile("proprietario") });
  test("/dashboard/imoveis a 1280 e 1024: um controlo de busca só (o da lista quando ela o mostra, senão o da faixa)", async ({ page }) => {
    for (const largura of [1280, 1024]) {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("mu-faixa").getByTestId("mu-faixa-aba")).toHaveCount(5, { timeout: 30_000 });
      const daFaixa = 'header [data-testid="mu-busca"]:visible, header [data-testid="mu-busca-icone"]:visible';
      await expect.poll(async () => (await page.locator(CAMPOS_DE_BUSCA).count()) + (await page.locator(daFaixa).count()), { timeout: 30_000 }).toBe(1);
      if (await page.getByTestId("imoveis-busca").isVisible()) {
        await expect(page.getByTestId("mu-busca")).toHaveCount(0);
        await expect(page.getByTestId("mu-busca-icone")).toHaveCount(0);
      }
    }
  });
});

test.describe("T2495 — E1488 sem sessão a faixa pública fica igual", () => {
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
