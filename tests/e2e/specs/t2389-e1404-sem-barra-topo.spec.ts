import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, entrarNaPagina } from "../fixtures/laboratorio";

/*
  T2389 — E1404 (Daniel, 11/12): no celular a barra do topo sai; a página abre direto no conteúdo. A 6.ª aba da barra de baixo
  é "Entrar" (visitante) ou "Conta" (com sessão), e com 6 abas os nomes curtos "Chat" e "Interesse". No tablet e no
  computador o topo fica. Na Busca, a faixa encosta no topo. Contas da massa da varredura no laboratório.
*/

const barra = (page: Page) => page.locator("nav[aria-label='Navegação principal']");

test.describe("T2389 — E1404 sem a barra do topo no celular", () => {
  test("visitante a 390: sem topo, aba Entrar, nomes curtos; a busca é a primeira coisa do Início", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByTestId("topo-publico")).toBeHidden();
    const entrar = barra(page).getByRole("link", { name: "Entrar" });
    await expect(entrar).toBeVisible();
    await expect(entrar).toHaveAttribute("href", "/auth");
    await expect(barra(page).locator("li")).toHaveCount(6);
    await expect(barra(page).getByText("Chat", { exact: true })).toBeVisible();
    // Nenhum rótulo cortado com 6 abas.
    const cortados = await barra(page).locator("a > span:last-child").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
    expect(cortados).toEqual([]);
    // Nada sem casa: os destinos do antigo menu ☰ estão no rodapé (Planos só com a chave de preços).
    const rodape = page.locator("footer");
    for (const [nome, href] of [["Buscar imóveis", "/buscar"], ["Para proprietários", "/para-proprietarios"], ["Para empresas", "/empresas"], ["Ser avaliador", "/parceiros/avaliadores"], ["Fale com a Viva", "/ajuda/fale-com-a-viva"]] as const)
      await expect(rodape.getByRole("link", { name: nome, exact: true }), nome).toHaveAttribute("href", href);
    // A busca vem antes do título no herói.
    const busca = await page.getByTestId("busca-principal").boundingBox();
    const h1 = await page.locator("h1").first().boundingBox();
    expect(busca!.y).toBeLessThan(h1!.y);
  });

  test("visitante a 390 na Busca: a faixa encosta no topo depois de rolar", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/buscar");
    await expect(page.getByTestId("topo-publico")).toBeHidden();
    const faixa = page.getByTestId("busca-topo-fixo");
    await expect(faixa).toBeVisible();
    await page.mouse.wheel(0, 900);
    await expect.poll(async () => Math.round((await faixa.boundingBox())!.y)).toBe(0);
  });

  for (const largura of [768, 1280]) {
    test(`visitante a ${largura}: o topo fica, e a busca do Início vem depois do título`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto("/");
      await expect(page.getByTestId("topo-publico")).toBeVisible();
      const busca = await page.getByTestId("busca-principal").boundingBox();
      const h1 = await page.locator("h1").first().boundingBox();
      expect(busca!.y).toBeGreaterThan(h1!.y);
    });
  }

  test.describe("com sessão (laboratório)", () => {
    test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");
    const CONTAS = [
      { nome: "DONO17", email: process.env.TESTES_VARREDURA_DONO17_EMAIL, senha: process.env.TESTES_VARREDURA_DONO17_SENHA, curtos: ["Interesse", "Chat"] },
      { nome: "INQUILINA", email: process.env.TESTES_VARREDURA_INQUILINA_EMAIL, senha: process.env.TESTES_VARREDURA_INQUILINA_SENHA, curtos: ["Chat"] },
    ];
    for (const c of CONTAS) {
      test(`${c.nome} a 390: o topo no painel (E1467), aba Conta; a Conta tem Ajuda e Notificações`, async ({ page }) => {
        test.skip(!c.email || !c.senha, "conta da massa ausente");
        await page.setViewportSize({ width: 390, height: 844 });
        await entrarNaPagina(page, c.email!, c.senha!);
        await page.goto("/dashboard");
        // Asserção alterada (E1467 / E1461, 12/12): o cabeçalho com logótipo, sino e foto voltou às telas com sessão.
        const topo = page.getByTestId("topo-celular");
        await expect(topo).toBeVisible();
        await expect(topo.locator("[data-testid^='sino-'][data-testid$='-celular']").first()).toBeVisible();
        for (const r of c.curtos) await expect(barra(page).getByText(r, { exact: true })).toBeVisible();
        const conta = barra(page).getByRole("link", { name: /Conta$/ });
        await expect(conta).toHaveAttribute("href", "/dashboard/conta");
        await conta.click();
        await expect(page).toHaveURL(/\/dashboard\/conta$/);
        await expect(conta).toHaveAttribute("aria-current", "page");
        const menu = page.getByTestId("conta-menu");
        await expect(menu.getByRole("link", { name: /Ajuda/ })).toBeVisible();
        await expect(menu.getByRole("link", { name: /Notificações/ })).toBeVisible();
        if (c.nome === "DONO17") await expect(menu.getByRole("button", { name: /Modo morador/ })).toBeVisible();
        // No /dashboard do site, no computador, o topo do painel fica.
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto("/dashboard");
        await expect(page.locator("[data-testid^='topo-']").filter({ hasNot: page.getByTestId("topo-celular") }).first()).toBeVisible();
      });
    }
  });
});
