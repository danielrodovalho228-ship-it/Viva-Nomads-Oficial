import { test, expect } from "@playwright/test";
import { abrirSecao } from "../fixtures/busca-folha";

/*
  T918 — E452 (rodada pública, 02/11; resposta do Muse, 05/11): "Nível" era um beco sem saída (painel só com texto e
  "Fechar"). Regra: ou o filtro oferece os níveis, ou não aparece como filtro. A pílula "Nível" só está na barra quando o
  resultado atual tem nível; sem nenhum, ela não aparece (e nunca há painel só com texto). Com ela, o painel traz as 3
  opções com contagem do resultado e pelo menos uma selecionável. 390 e 1280. Usa os anúncios do ambiente (qualquer base).
  E1390 (busca à FF, 10/12): a pílula Nível saiu da barra; o Nível é o grupo painel-nivel da seção "Só na Viva" da folha
  "Filtros", com a mesma regra (só aparece com nível para escolher, ou com um já escolhido).
*/
for (const [largura, altura] of [[390, 844], [1280, 800]] as const) {
  test.describe(`T918 — E452 a ${largura}px`, { tag: ["@E452", "@ao-vivo-seguro"] }, () => {
    test.beforeEach(async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: largura, height: altura });
    });

    test("a pílula Nível nunca abre um painel sem opção selecionável", async ({ page }) => {
      await page.goto("/buscar", { waitUntil: "networkidle" });
      await expect(page.getByTestId("linha-pilulas")).toBeVisible();
      // Asserção alterada (E1390, 10/12): o Nível mora no grupo painel-nivel da seção "Só na Viva" da folha "Filtros".
      await expect(page.getByTestId("pilula-nivel")).toHaveCount(0);
      const secao = await abrirSecao(page, "so-na-viva");
      const painel = secao.getByTestId("painel-nivel");
      if ((await painel.count()) === 0) {
        // Resultado sem nível: nada de filtro que não filtra.
        await expect(secao.locator('[data-testid^="faceta-nivel-"]')).toHaveCount(0);
        return;
      }
      await expect(painel).toBeVisible();
      // Asserção alterada (E1390, 10/12): as opções são faceta-nivel-* (antes pilula-nivel-*).
      await expect(painel.locator('button[data-testid^="faceta-nivel-"]')).toHaveCount(3);
      for (const v of ["essencial", "conforto", "premium"]) await expect(painel.getByTestId(`faceta-nivel-${v}-n`)).toHaveText(/·\s*\d+/);
      const selecionaveis = painel.locator('button[data-testid^="faceta-nivel-"]:not([disabled])');
      expect(await selecionaveis.count(), "ao menos uma opção selecionável").toBeGreaterThan(0);
      await selecionaveis.first().click();
      // Asserção alterada (E1390, 10/12): a escolha da folha vale no "Mostrar N imóveis"; o filtro ligado conta no selo
      // do botão Filtros (antes, o valor da pílula Nível).
      await page.getByTestId("aplicar-filtros").click();
      await expect(page).toHaveURL(/nivel=/);
      await expect(page.getByTestId("pilula-mais")).not.toHaveAttribute("data-n", "0");
      await page.screenshot({ path: `tests/laboratorio/saida/t918-e452-${largura}.png` });
    });

    test("busca sem nenhum anúncio: a pílula Nível não aparece", async ({ page }) => {
      await page.goto("/buscar?local=Manaus", { waitUntil: "networkidle" });
      await expect(page.getByTestId("linha-pilulas")).toBeVisible();
      await expect(page.getByTestId("pilula-nivel")).toHaveCount(0);
      // Asserção alterada (E1390, 10/12): o Nível mora na seção "Só na Viva" da folha — sem anúncio, o grupo não aparece.
      const secao = await abrirSecao(page, "so-na-viva");
      await expect(secao.getByTestId("painel-nivel")).toHaveCount(0);
      await expect(secao.locator('[data-testid^="faceta-nivel-"]')).toHaveCount(0);
    });

    test("?nivel= que zerou a busca: a pílula fica (ativa) para desligar o filtro", async ({ page }) => {
      await page.goto("/buscar?nivel=premium", { waitUntil: "networkidle" });
      // Asserção alterada (E1390, 10/12): o Nível mora na seção "Só na Viva" da folha; com ?nivel= ligado o grupo fica, com
      // a opção escolhida marcada e clicável para desligar.
      const secao = await abrirSecao(page, "so-na-viva");
      const premium = secao.getByTestId("painel-nivel").getByTestId("faceta-nivel-premium");
      await expect(premium).toHaveAttribute("aria-pressed", "true");
      await expect(premium).toBeEnabled();
      await premium.click();
      await expect(premium).toHaveAttribute("aria-pressed", "false");
    });
  });
}
