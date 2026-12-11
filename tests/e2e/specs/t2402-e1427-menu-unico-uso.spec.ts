import { test, expect, type Page } from "@playwright/test";

/*
  t2402 — E1427 (menu único) @E1427: o protótipo usado com o dedo e o teclado, a 390 e a 1280 (o mesmo painel nas duas).
  ≡ à direita abre o painel pela direita; X, Esc e o véu fecham; o foco vai ao X e volta ao ≡; a foto leva ao Perfil
  sem abrir o menu; os grupos abrem no lugar, um de cada vez; tocar numa folha fecha o menu e o nome da tela vai para a
  faixa; a barra de baixo segue a área da tela aberta (proprietário em "Favoritos" → barra do morador); o visitante não
  tem barra. Não pede login (a rota do laboratório é pública fora da produção).
*/
test.use({ storageState: { cookies: [], origins: [] } });
const rota = (p: string) => `/laboratorio/prototipos/menu-unico/${p}`;

async function abrirMenu(page: Page) {
  await page.getByTestId("mu-abrir-menu").click();
  await expect(page.getByTestId("mu-painel")).toBeVisible();
}

test.describe("t2402 — o menu único usado com o dedo e o teclado @E1427", () => {
  for (const largura of [390, 1280]) {
    test(`${largura} px — o ≡ à direita abre o mesmo painel pela direita; X, Esc e o véu fecham`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await page.goto(rota("proprietario"));
      const faixa = await page.getByTestId("mu-faixa").boundingBox();
      const ham = await page.getByTestId("mu-abrir-menu").boundingBox();
      expect(ham!.x + ham!.width, "≡ no canto direito").toBeGreaterThan(faixa!.width - 60);
      expect(ham!.height, "toque de 44 px").toBeGreaterThanOrEqual(44);
      await abrirMenu(page);
      const painel = await page.getByTestId("mu-painel").boundingBox();
      expect(Math.round(painel!.x + painel!.width), "o painel encosta à direita").toBe(largura);
      await expect(page.getByTestId("mu-fechar")).toBeFocused();
      await page.getByTestId("mu-fechar").click();
      await expect(page.getByTestId("mu-painel")).toBeHidden();
      await expect(page.getByTestId("mu-abrir-menu")).toBeFocused();
      await abrirMenu(page);
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("mu-painel")).toBeHidden();
      await abrirMenu(page);
      await page.getByTestId("mu-veu").click({ position: { x: 10, y: 400 } });
      await expect(page.getByTestId("mu-painel")).toBeHidden();
    });
  }

  test("390 px — a foto leva ao Perfil e não abre o menu; o cartão do menu também leva ao Perfil", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(rota("morador"));
    await page.getByTestId("mu-foto").click();
    await expect(page.getByTestId("mu-painel")).toBeHidden();
    await expect(page.getByTestId("mu-titulo")).toHaveText("Perfil");
    await expect(page.getByTestId("mu-conteudo")).toHaveAttribute("data-tela", "/dashboard/conta/perfil");
    await abrirMenu(page);
    await page.getByTestId("mu-cartao-perfil").click();
    await expect(page.getByTestId("mu-conteudo")).toHaveAttribute("data-tela", "/dashboard/conta/perfil");
  });

  test("390 px — os grupos abrem no lugar, um de cada vez; a folha fecha o menu e dá o nome à faixa", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(rota("proprietario"));
    await abrirMenu(page);
    await page.getByTestId("mu-grupo-imoveis").click();
    await expect(page.getByTestId("mu-grupo-imoveis")).toHaveAttribute("aria-expanded", "true");
    await page.getByTestId("mu-grupo-conta").click();
    await expect(page.getByTestId("mu-grupo-imoveis")).toHaveAttribute("aria-expanded", "false");
    // Notificações e Avaliações moram na Conta.
    const conta = page.getByTestId("mu-filhos-conta");
    await expect(conta.locator('[data-href="/dashboard/notificacoes"]')).toHaveCount(1);
    await expect(conta.locator('[data-href="/dashboard/avaliacoes"]')).toHaveCount(1);
    await conta.locator('[data-href="/dashboard/conta/seguranca"]').click();
    await expect(page.getByTestId("mu-painel")).toBeHidden();
    await expect(page.getByTestId("mu-titulo")).toHaveText("Segurança e verificações");
  });

  test("390 px — a barra segue a área da tela aberta: o proprietário em Favoritos vê a barra do morador, sem aba Conta", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(rota("proprietario"));
    const abas = page.getByTestId("mu-barra").getByTestId("mu-aba");
    await expect(abas).toHaveText(["Início", "Anúncios", "Interessados", "Contratos", "Mensagens"].map((t) => new RegExp(`^${t}`)));
    await abrirMenu(page);
    await page.getByTestId("mu-grupo-moradia").click();
    await page.getByTestId("mu-filhos-moradia").locator('[data-href="/dashboard/favoritos"]').click();
    await expect(page.getByTestId("mu-casca")).toHaveAttribute("data-papel-barra", "morador");
    await expect(abas).toHaveText(["Início", "Buscar", "Pedidos", "Mensagens", "Estadia"].map((t) => new RegExp(`^${t}`)));
    await expect(page.getByTestId("mu-barra").getByText("Conta")).toHaveCount(0);
  });

  test("390 px — o visitante: logotipo · Entrar · ≡, sem barra; o menu termina em \"Entrar ou criar conta\"", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(rota("visitante"));
    await expect(page.getByTestId("mu-barra")).toHaveCount(0);
    await expect(page.getByTestId("mu-entrar")).toBeVisible();
    await abrirMenu(page);
    await expect(page.getByTestId("mu-lista-visitante").getByTestId("mu-item")).toHaveCount(6);
    await expect(page.getByTestId("mu-entrar-menu")).toHaveText("Entrar ou criar conta");
  });
});
