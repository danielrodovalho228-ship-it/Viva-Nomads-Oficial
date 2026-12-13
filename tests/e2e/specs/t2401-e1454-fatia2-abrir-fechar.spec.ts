import { test, expect, type Page } from "@playwright/test";
import { abrirAbreFecha, fecharAbreFecha } from "../fixtures/abre-fecha";

/*
  T2401 — E1454 fatia 2 (12/12) @E1454: os botões de abrir e fechar nos blocos longos da página do anúncio, como no
  mockup aprovado (pagina-anuncio-ube003-completa, quadros "A página" e "O que abre"). No anúncio de exemplo ube-008
  (8 comodidades do imóvel, 3 avaliações de exemplo), a 390 e 1280 px, sem sessão:
   • Bom saber: cada tema começa fechado, com a frase-resumo; um toque abre o detalhe ali mesmo e outro fecha;
   • Tem: as 6 principais à vista; "Ver tudo o que tem" abre a lista completa ali mesmo (nenhuma folha);
   • Calendário: dois meses à vista; "Ver mais meses" abre o resto da época;
   • Avaliações: as duas mais recentes à vista; "Ver todas as avaliações" abre a terceira;
   • nada disto cria rolagem lateral.
  A regra pura e o render estão no unitário (src/lib/anuncio/e1454-fatia2.test.ts e
  src/components/property/e1454-fatia2.render.test.ts); esta spec prova o toque no navegador.
*/

async function alterna(page: Page, botao: string, painelVisivel: () => Promise<void>, painelEscondido: () => Promise<void>) {
  const b = page.getByTestId(botao);
  await b.scrollIntoViewIfNeeded();
  await expect(b).toHaveAttribute("aria-expanded", "false");
  await painelEscondido();
  await abrirAbreFecha(b);
  await painelVisivel();
  await fecharAbreFecha(b);
  await painelEscondido();
}

for (const largura of [390, 1280]) {
  test.describe(`T2401 — abrir e fechar na página do anúncio a ${largura}px`, () => {
    test.use({ viewport: { width: largura, height: 900 }, storageState: { cookies: [], origins: [] } });

    test("Bom saber, Tem, calendário e avaliações começam fechados e abrem ali mesmo", async ({ page }) => {
      await page.goto("/imoveis/ube-008", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("bom-saber")).toBeVisible({ timeout: 30_000 });

      // Bom saber: o resumo à vista, o detalhe atrás do toque.
      const cancel = page.getByTestId("bom-saber-cancelamento");
      await expect(cancel).toContainText("Nada é cobrado antes da assinatura");
      const detalhe = cancel.getByText("contrato assinado pelas duas partes", { exact: false });
      await alterna(
        page,
        "bom-saber-cancelamento-botao",
        () => expect(detalhe).toBeVisible(),
        () => expect(detalhe).toBeHidden()
      );
      for (const chave of ["caucao", "seguranca", "manutencao"])
        await expect(page.getByTestId(`bom-saber-${chave}-botao`)).toHaveAttribute("aria-expanded", "false");

      // Tem: 6 à vista e a lista completa no botão, sem folha.
      await expect(page.getByTestId("comodidades-principais").getByTestId("comodidade-item")).toHaveCount(6);
      const lista = page.getByTestId("comodidades-lista-completa");
      await alterna(
        page,
        "comodidades-ver-todas",
        () => expect(lista.getByTestId("comodidade-item")).toHaveCount(8),
        () => expect(lista).toBeHidden()
      );
      await expect(page.getByRole("dialog")).toHaveCount(0);

      // Calendário: dois meses à vista, o resto da época no botão.
      const disponibilidade = page.locator("#disponibilidade");
      const mesesVisiveis = () => disponibilidade.locator("p", { hasText: / de 20\d\d$/ }).filter({ visible: true });
      await expect(mesesVisiveis()).toHaveCount(2, { timeout: 20_000 });
      const mais = page.getByTestId("calendario-mais-meses");
      await mais.scrollIntoViewIfNeeded();
      await abrirAbreFecha(mais);
      expect(await mesesVisiveis().count()).toBeGreaterThan(2);
      await fecharAbreFecha(mais);
      await expect(mesesVisiveis()).toHaveCount(2);

      // Avaliações de exemplo: as duas mais recentes à vista, a terceira no botão.
      const av = page.getByTestId("avaliacoes-exemplo");
      await expect(av.getByText("Cláudio S.")).toBeVisible();
      await expect(av.getByText("Vanessa T.")).toBeVisible();
      await alterna(
        page,
        "avaliacoes-ver-todas",
        () => expect(av.getByText("Rodrigo J.")).toBeVisible(),
        () => expect(av.getByText("Rodrigo J.")).toBeHidden()
      );

      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    });
  });
}
