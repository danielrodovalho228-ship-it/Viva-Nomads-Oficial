import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, entrarNaPagina } from "../fixtures/laboratorio";

/*
  T2427 — E1427 + E1423, o MENU ÚNICO a sério (ordem do Gerente; forma aprovada a 11/12, protótipo #4561): um menu só
  para tudo. Em todas as telas com sessão (a busca incluída) a faixa tem o sino com o contador, a foto (leva ao Perfil e
  NÃO abre o menu) e o ≡ à direita; o ≡ abre o painel pela direita com a pessoa no topo, os grupos que abrem no sítio, a
  Conta, a Ajuda e Sair. No computador as abas do topo e o "Conta ▾" saíram. Contas da massa da varredura no laboratório.
*/

const painel = (page: Page) => page.locator("[data-testid='menu-unico-painel']:visible");

async function abrirMenu(page: Page, topo: ReturnType<Page["getByTestId"]>) {
  const abrir = topo.getByTestId("abrir-menu-unico");
  await expect(abrir).toBeVisible();
  await abrir.click();
  await expect(painel(page)).toBeVisible();
  return abrir;
}

test.describe("T2427 — E1427 menu único", () => {
  test("visitante a 390: sem sessão o topo segue fora do celular (E1404) e não há ≡ do menu único", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByTestId("topo-publico")).toBeHidden();
    await expect(page.getByTestId("abrir-menu-unico")).toHaveCount(0);
  });

  test.describe("com sessão (laboratório)", () => {
    test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");
    const DONO = { email: process.env.TESTES_VARREDURA_DONO17_EMAIL, senha: process.env.TESTES_VARREDURA_DONO17_SENHA };
    const INQ = { email: process.env.TESTES_VARREDURA_INQUILINA_EMAIL, senha: process.env.TESTES_VARREDURA_INQUILINA_SENHA };

    for (const largura of [390, 1280]) {
      test(`dono a ${largura}: faixa sino · foto · ≡; a foto vai ao Perfil; o ≡ abre o painel pela direita e um grupo abre no sítio`, async ({ page }) => {
        test.skip(!DONO.email || !DONO.senha, "conta da massa ausente");
        await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
        await entrarNaPagina(page, DONO.email!, DONO.senha!);
        await page.goto("/dashboard");
        const topo = page.getByTestId(largura === 390 ? "topo-celular" : "topo-dono");
        await expect(topo).toBeVisible();
        const faixa = topo.getByTestId("faixa-sessao");
        // Ordem: sino, foto, ≡ (o ≡ é o último, à direita).
        const caixas = await Promise.all([faixa.locator("[data-testid^='sino-']").first(), faixa.getByTestId("faixa-foto"), faixa.getByTestId("abrir-menu-unico")].map((l) => l.boundingBox()));
        expect(caixas.every(Boolean)).toBe(true);
        expect(caixas[0]!.x).toBeLessThan(caixas[1]!.x);
        expect(caixas[1]!.x).toBeLessThan(caixas[2]!.x);
        // No computador as abas do topo e o "Conta ▾" saíram (tudo está no ≡).
        await expect(page.getByTestId("abas-dono")).toHaveCount(0);
        await expect(page.locator("[data-testid='conta-dono'],[data-testid='conta-dono-celular']")).toHaveCount(0);

        // A foto leva ao Perfil e não abre o menu.
        await faixa.getByTestId("faixa-foto").click();
        await expect(page).toHaveURL(/\/dashboard\/conta\/perfil$/);
        await expect(painel(page)).toHaveCount(0);

        const abrir = await abrirMenu(page, topo);
        const p = painel(page);
        // Entra pela direita: encosta na borda direita da janela.
        const caixa = (await p.boundingBox())!;
        expect(Math.round(caixa.x + caixa.width)).toBe(largura);
        await expect(p.getByTestId("menu-unico-cartao-perfil")).toHaveAttribute("href", "/dashboard/conta/perfil");
        // Quem é dono e morador vê os dois grupos, sem "Ver como".
        await expect(p.getByTestId("menu-unico-grupo-imoveis")).toBeVisible();
        await expect(p.getByTestId("menu-unico-grupo-moradia")).toBeVisible();
        await expect(p.getByText(/Ver como|Modo morador|Modo proprietário/)).toHaveCount(0);
        // A Conta mora no menu.
        await p.getByTestId("menu-unico-grupo-conta").click();
        await expect(p.getByTestId("menu-unico-filhos-conta").getByRole("link", { name: "Notificações" })).toBeVisible();
        await expect(p.getByRole("button", { name: /Sair/ })).toBeVisible();
        // Esc fecha e o foco volta ao ≡.
        await page.keyboard.press("Escape");
        await expect(painel(page)).toHaveCount(0);
        await expect(abrir).toBeFocused();

        // O grupo abre no sítio e a folha navega e fecha o painel.
        await abrirMenu(page, topo);
        const grupo = painel(page).getByTestId("menu-unico-grupo-imoveis");
        await grupo.click();
        await expect(grupo).toHaveAttribute("aria-expanded", "true");
        await painel(page).getByTestId("menu-unico-filhos-imoveis").getByRole("link", { name: "Anúncios", exact: true }).click();
        await expect(page).toHaveURL(/\/dashboard\/imoveis$/);
        await expect(painel(page)).toHaveCount(0);
      });
    }

    test("inquilina a 390: só morador — Minha moradia e \"Anunciar meu imóvel\", sem os grupos do dono", async ({ page }) => {
      test.skip(!INQ.email || !INQ.senha, "conta da massa ausente");
      await page.setViewportSize({ width: 390, height: 844 });
      await entrarNaPagina(page, INQ.email!, INQ.senha!);
      await page.goto("/dashboard");
      await abrirMenu(page, page.getByTestId("topo-celular"));
      const p = painel(page);
      await expect(p.getByTestId("menu-unico-grupo-moradia")).toBeVisible();
      await expect(p.getByTestId("menu-unico-grupo-imoveis")).toHaveCount(0);
      await expect(p.getByRole("link", { name: /Anunciar meu imóvel/ })).toHaveAttribute("href", "/dashboard/imoveis/novo");
    });

    for (const largura of [390, 1280]) {
      test(`na Busca com sessão a ${largura}: o topo fica, com a mesma faixa e o mesmo menu`, async ({ page }) => {
        test.skip(!INQ.email || !INQ.senha, "conta da massa ausente");
        await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
        await entrarNaPagina(page, INQ.email!, INQ.senha!);
        await page.goto("/buscar");
        const topo = page.getByTestId("topo-publico");
        await expect(topo).toBeVisible();
        await expect(topo.getByTestId("nav-meu-painel")).toHaveCount(0);
        await expect(topo.getByTestId("faixa-foto")).toHaveAttribute("href", "/dashboard/conta/perfil");
        await expect(topo.locator("[data-testid^='sino-publico']").first()).toBeVisible();
        await abrirMenu(page, topo);
        await expect(painel(page).getByTestId("menu-unico-grupo-moradia")).toBeVisible();
      });
    }
  });
});
