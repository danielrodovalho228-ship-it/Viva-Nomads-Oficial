import { test, expect, type Page } from "@playwright/test";

/**
 * T157 — Lote busca (ordem 826719b1, D1/D5/D12), pública, 390 e 1280 px.
 * D1: "Até R$ 2.500" não mostra anúncio de total maior; D5: Limpar filtros zera a descrição e os chips;
 * D12: clicar no coração não navega para o anúncio (E448: o visitante vai para a porta de login).
 * E82-A: a descrição vive numa folha ("Descrever o que procuro"), que fecha ao aplicar; limpar é o "Limpar filtros"
 * do estado vazio ou o "Limpar tudo" da folha de filtros.
 */

// Asserção alterada (E1358, 07/12): o cartão não mostra mais o "R$ X/mês"; mostra o total da estadia ("R$ Y" +
// "por N meses"). O filtro de preço segue sobre o total do MÊS, que é Y / N (o cartão arredonda Y ao real).
async function totaisDosCartoes(page: Page): Promise<number[]> {
  return page.getByTestId("cartao-preco").evaluateAll((els) =>
    els
      .map((el) => {
        const y = Number((el.querySelector('[data-testid="cartao-preco-total"]')?.textContent?.match(/R\$\s*([\d.]+)/)?.[1] ?? "0").replace(/\./g, ""));
        const n = Number(el.querySelector('[data-testid="cartao-preco-rotulo"]')?.textContent?.match(/por (\d+) m[eê]s/)?.[1] ?? "0");
        return n > 0 ? Math.floor(y / n) : 0;
      })
      .filter((v) => v > 0),
  );
}

for (const largura of [390, 1280]) {
  test.describe(`T157 — Lote busca (${largura} px)`, () => {
    test.use({ viewport: { width: largura, height: largura === 390 ? 844 : 900 } });

    test("filtro de preço vale para o total do mês do cartão", async ({ page }) => {
      await page.goto("/buscar?preco=2500", { waitUntil: "networkidle" });
      const totais = await totaisDosCartoes(page);
      for (const t of totais) expect(t).toBeLessThanOrEqual(2500);
    });

    test("Limpar filtros zera o campo de descrição e os chips", async ({ page }) => {
      await page.goto("/buscar", { waitUntil: "networkidle" });
      await page.getByTestId("abrir-descrever").click();
      const folha = page.getByTestId("folha-descrever");
      await folha.getByLabel("Descreva o lugar ideal").fill("2 quartos, aceita gato, até 2.500");
      await folha.getByTestId("descricao-aplicar").click();
      // Aplicar fecha a folha; os filtros da frase entram na busca.
      await expect(folha).toHaveCount(0);
      await expect(page).toHaveURL(/preco=2500/);
      // Asserção alterada (E1390, 10/12): a pílula "Preço" saiu da barra; o valor aparece na linha de resumo (barra-resumo).
      // Asserção alterada (E1397, 11/12): o resumo da barra segue o app real — "·" entre as partes e "Adicionar orçamento".
      await expect(page.getByTestId("barra-resumo")).toHaveText(/· Até R\$ 2\.500$/);
      // Sem resultado: o "Limpar filtros" do estado vazio; com resultado: "Limpar tudo" da folha de filtros.
      const vazia = page.getByTestId("busca-vazia-limpar");
      if (await vazia.isVisible()) await vazia.click();
      else {
        await page.getByTestId("pilula-mais").click();
        const filtros = page.getByRole("dialog", { name: "Filtros" });
        await filtros.getByTestId("limpar-tudo").click();
        await filtros.getByTestId("aplicar-filtros").click();
      }
      await expect(page).not.toHaveURL(/preco=/);
      // Asserção alterada (E1390, 10/12): sem preço, a linha de resumo volta a "Adicionar preço".
      // Asserção alterada (E1397, 11/12): o resumo da barra segue o app real — "·" entre as partes e "Adicionar orçamento".
      await expect(page.getByTestId("barra-resumo")).toHaveText(/· Adicionar orçamento$/);
      // Reaberta, a descrição volta vazia e sem chips.
      await page.getByTestId("abrir-descrever").click();
      await expect(folha.getByTestId("descricao-chips")).toHaveCount(0);
      await expect(folha.getByLabel("Descreva o lugar ideal")).toHaveValue("");
    });

    test("E448: visitante toca no coração → porta de login (não abre o anúncio, não guarda sem conta)", async ({ page }) => {
      await page.goto("/buscar", { waitUntil: "networkidle" });
      // O botão não está dentro de um link.
      expect(await page.locator("a button").count()).toBe(0);
      const coracao = page.getByRole("button", { name: "Adicionar aos favoritos" }).first();
      await expect(coracao).toBeVisible();
      await coracao.click();
      await page.waitForURL((u) => u.pathname === "/auth" && u.searchParams.get("motivo") === "favorito", { timeout: 15_000 });
      expect(new URL(page.url()).searchParams.get("redirect")).toMatch(/^\/buscar/);
    });
  });
}
