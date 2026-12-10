import { test, expect } from "@playwright/test";
import { abrirSecao, abrirTodasAsSecoes } from "../fixtures/busca-folha";

/**
 * T1157 — E589 (relato do Daniel, uso real 05/11): "Mais filtros (1)" preso. Limpar os filtros e fechar a folha sem
 * tocar em "Mostrar N imóveis" deixava o filtro no contador, na URL e na lista. Agora "Limpar tudo" limpa a busca na
 * hora (a folha segue aberta e vazia). Em 390 e 1280 px. @criticos
 */
for (const [largura, altura] of [[390, 844], [1280, 800]] as const) {
  test(`${largura}px — "Limpar tudo" e fechar a folha zera o contador, a URL e a lista @criticos`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: largura, height: altura });
    await expect(async () => {
      await page.goto("/buscar?local=Uberl%C3%A2ndia&pronto=1", { waitUntil: "domcontentloaded" });
      // Asserção alterada (E1390, 10/12): o botão Filtros mostra a contagem no selo (data-n), não mais "(1)" no texto.
      await expect(page.getByTestId("pilula-mais")).toHaveAttribute("data-n", "1", { timeout: 5_000 });
    }).toPass({ timeout: 60_000 });

    await page.getByTestId("pilula-mais").click();
    const folha = page.getByTestId("painel-filtros");
    // Asserção alterada (E1390, 10/12): "Pronto para Morar" é caixa de marcar na seção "Só na Viva" (fechada ao abrir).
    await abrirSecao(page, "so-na-viva");
    await expect(folha.getByTestId("faceta-pronto")).toBeChecked();
    await folha.getByTestId("limpar-tudo").click();
    // A folha segue aberta e vazia; a busca já foi limpa.
    await expect(folha).toBeVisible();
    // Asserção alterada (E1390, 10/12): as seções abrem-se todas para ver a folha inteira; vazia = nenhum chip ligado
    // (aria-pressed) e nenhuma caixa de marcar marcada.
    await abrirTodasAsSecoes(page);
    await expect(folha.locator('[aria-pressed="true"]')).toHaveCount(0);
    await expect(folha.locator('input[type="checkbox"]:checked')).toHaveCount(0);
    await expect(page).not.toHaveURL(/pronto=1/);

    // Fecha SEM tocar em "Mostrar N imóveis": nada volta.
    await folha.getByRole("button", { name: "Fechar" }).click();
    await expect(folha).toHaveCount(0);
    // Asserção alterada (E1390, 10/12): contador zerado = selo do botão Filtros com data-n "0".
    await expect(page.getByTestId("pilula-mais")).toHaveAttribute("data-n", "0");
    await expect(page).not.toHaveURL(/pronto=1/);
  });
}
