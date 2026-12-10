import { test, expect } from "@playwright/test";
import { apagarMassaFiltrosBusca, criarMassaFiltrosBusca, type MassaFiltros } from "../fixtures/massa-filtros-busca";
import { abrirSecao } from "../fixtures/busca-folha";

// Frente 3 (busca): desde o E131 os exemplos saem das contagens quando há anúncio real; no laboratório, um anúncio real
// cobre os atalhos e chips que este spec toca (fixtures/massa-filtros-busca.ts). Fora do laboratório, nada muda.
let massaFiltros: MassaFiltros | null = null;
test.beforeAll(async () => {
  massaFiltros = await criarMassaFiltrosBusca();
});
test.afterAll(async () => {
  await apagarMassaFiltrosBusca(massaFiltros);
});

/**
 * T78 — ordem 583d2e71: filtros de estadia longa na /buscar. Dois filtros combinados vão para a URL e a
 * lista só diminui; imóvel sem a informação não aparece. FILTROS-2: Wi-Fi e cozinha equipada saíram dos
 * chips (são do padrão mínimo, garantidos em todos) — ficam garagem e máquina de lavar, mais a linha de garantia.
 * E1390 (busca à FF, 10/12): as comodidades moram na seção "Comodidades" da folha (fechada ao abrir), como caixas de marcar.
 */
test.describe("T78 — Filtros de estadia longa", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("1280 px: dois filtros combinados vão para a URL e a lista nunca aumenta", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    const total = async () => await page.locator('a[href^="/imoveis/"]').count();
    const antes = await total();
    // Prompt 40: "Mais filtros" abre a folha lateral; a escolha vale ao tocar em "Mostrar N imóveis".
    // E82-A: "Mais filtros" é a pílula da linha única (sem busca compacta no cabeçalho).
    const aplicar = async (nome: string) => {
      await page.getByTestId("pilula-mais").click();
      const folha = page.getByRole("dialog", { name: "Filtros" });
      // Asserção alterada (E1390, 10/12): a comodidade é caixa de marcar na seção "Comodidades" (fechada ao abrir).
      await abrirSecao(page, "comodidades");
      await folha.getByRole("checkbox", { name: nome, exact: true }).check();
      const botao = folha.getByTestId("aplicar-filtros");
      test.skip(await botao.isDisabled(), `Sem imóvel com ${nome} nesta base.`);
      await botao.click();
      await expect(folha).toHaveCount(0);
    };
    await aplicar("Máquina de lavar");
    await expect(page).toHaveURL(/comod=lavar/);
    const um = await total();
    expect(um).toBeLessThanOrEqual(antes);
    await aplicar("Garagem");
    await expect(page).toHaveURL(/comod=lavar(%2C|,)garagem/);
    expect(await total()).toBeLessThanOrEqual(um);
  });

  for (const largura of [360, 390]) {
    test(`${largura} px: painel de filtros tem garagem e lavar, a linha de garantia, grava na URL e não estoura a largura`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 844 });
      await page.goto("/buscar", { waitUntil: "networkidle" });
      await page.getByTestId("pilula-mais").click();
      const painel = page.getByRole("dialog", { name: "Filtros" });
      // Asserção alterada (E1390, 10/12): as comodidades moram na seção "Comodidades" (fechada ao abrir), como caixas de
      // marcar (antes, chips/botões).
      await abrirSecao(page, "comodidades");
      const bloco = painel.getByTestId("painel-comodidades");
      for (const nome of ["Garagem", "Máquina de lavar"]) {
        await expect(bloco.getByRole("checkbox", { name: nome, exact: true })).toBeVisible();
      }
      for (const nome of ["Wi-Fi", "Cozinha equipada"]) {
        await expect(bloco.getByRole("checkbox", { name: nome, exact: true })).toHaveCount(0);
        await expect(bloco.getByRole("button", { name: nome, exact: true })).toHaveCount(0);
      }
      await expect(painel.getByTestId("painel-garantia-minima")).toBeVisible();
      await bloco.getByRole("checkbox", { name: "Garagem", exact: true }).check();
      await bloco.getByRole("checkbox", { name: "Máquina de lavar", exact: true }).check();
      await painel.screenshot({ path: `tests/laboratorio/saida/t78-painel-comodidades-${largura}.png` });
      const aplicar = painel.getByTestId("aplicar-filtros");
      if (await aplicar.isEnabled()) {
        await aplicar.click();
        await expect(page).toHaveURL(/comod=garagem(%2C|,)lavar|comod=lavar(%2C|,)garagem/);
      }
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(sobra).toBeLessThanOrEqual(1);
    });
  }

  test("URL com lixo em ?comod= é ignorada sem quebrar a página", async ({ page }) => {
    await page.goto("/buscar?comod=wifi,<script>alert(1)</script>,x", { waitUntil: "networkidle" });
    await expect(page.getByTestId("busca")).toBeVisible();
  });
});
