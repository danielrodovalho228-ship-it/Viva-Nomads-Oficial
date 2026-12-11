import { test, expect } from "@playwright/test";
import { comPrecos } from "../fixtures/precos";

/*
  T669 — MS-1/PUBLICO-A: topo público simples (Imóveis · Anunciar · Empresas · Parceiros [E458] + "Fale com a Viva" em texto + Entrar
  como único botão cheio), sem globo e sem menu "Mais". Publicar pedido, Como funciona, Preços e Parceiros no rodapé;
  Parceiros também dentro do Fale com a Viva. 1280 e 390, com prints.
*/
const SAIDA = "tests/laboratorio/saida";

// Asserção alterada (E1404, 11/12): sem a barra do topo no celular (< 768 px), o menu ☰ vive do tablet (768–1023 px) para cima; a 390 px os mesmos destinos moram no rodapé e o Entrar na barra de baixo (T2389).
// Antes: [1280, 390].
for (const largura of [1280, 768] as const) {
  test.describe(`T669 — topo público a ${largura} px`, () => {
    test.use({ viewport: { width: largura, height: largura === 768 ? 1024 : 900 } });

    test("topo simples; o resto no rodapé; o avaliador no Fale com a Viva (E1368)", async ({ page }) => {
      await page.goto("/", { waitUntil: "domcontentloaded" });
      const topo = page.getByTestId("topo-publico");
      await expect(topo).toBeVisible({ timeout: 30_000 });
      if (largura === 1280) {
        await expect(page.getByTestId("nav-links").getByRole("link")).toHaveText(["Imóveis", "Para proprietários", "Empresas", "Para avaliadores", ...comPrecos("Planos")]);
        await expect(page.getByTestId("nav-fale-com-a-viva")).toHaveText("Fale com a Viva");
        await expect(page.getByTestId("nav-entrar")).toHaveText("Entrar");
      } else {
        await page.getByTestId("nav-menu").click();
        await expect(page.getByTestId("nav-menu-lista").getByRole("link")).toHaveText(["Imóveis", "Para proprietários", "Empresas", "Para avaliadores", ...comPrecos("Planos"), "Fale com a Viva", "Entrar"]);
      }
      for (const fora of ["Publicar pedido", "Como funciona", "Preços", "Mais"]) await expect(topo.getByText(fora, { exact: true })).toHaveCount(0);
      await expect(topo.locator('[aria-label*="idioma" i], [data-testid*="idioma"]')).toHaveCount(0);
      await page.screenshot({ path: `${SAIDA}/t669-topo-${largura}.png` });

      const rodape = page.locator("footer");
      // Asserção alterada (E1368, decisão do Daniel 09/12): "Parceiros" sai do cromo e da ajuda; fica a entrada do avaliador.
      for (const [nome, href] of [["Publicar pedido", "/pedidos/novo"], ["Como funciona", "/como-funciona"], ...comPrecos(["Preços", "/planos"] as const), ["Ser avaliador", "/parceiros/avaliadores"]] as const)
        await expect(rodape.getByRole("link", { name: nome, exact: true })).toHaveAttribute("href", href);
      await rodape.scrollIntoViewIfNeeded();
      await rodape.screenshot({ path: `${SAIDA}/t669-rodape-${largura}.png` });

      await page.goto("/ajuda/fale-com-a-viva", { waitUntil: "domcontentloaded" });
      const avaliador = page.getByTestId("fale-avaliador");
      await expect(avaliador).toHaveAttribute("href", "/parceiros/avaliadores", { timeout: 30_000 });
      await avaliador.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${SAIDA}/t669-fale-avaliador-${largura}.png` });
    });
  });
}
