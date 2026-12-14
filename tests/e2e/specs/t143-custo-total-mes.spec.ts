import { test, expect } from "@playwright/test";
import { semFraseDaCaucao } from "../../../src/lib/varredura-texto";

/**
 * T143 — Custo total do mês (ordem 1a555bfa): o MESMO número na coluna de reserva,
 * no cartão da busca e na barra fixa do celular, em ube-001 e ube-005 (390 e 1280 px).
 * Pagamentos únicos ficam fora do total; IPTU avisado; sem "aluguel"/"comissão".
 */
const num = (t: string) => Number((t.match(/R\$\s?([\d.]+)(?:,\d+)?/)?.[1] ?? "").replace(/\./g, ""));

for (const id of ["ube-001", "ube-005"]) {
  test.describe(`T143 — ${id}`, () => {
    test("1280 px: total por mês na coluna, único fora do total, IPTU avisado", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(`/imoveis/${id}`, { waitUntil: "domcontentloaded" });
      await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
      const card = page.locator("#cartao-preco");
      await expect(card.getByText("Quanto você paga por mês")).toBeVisible();
      const total = num((await card.getByTestId("total-por-mes").innerText()));
      expect(total).toBeGreaterThan(0);
      await expect(card.getByTestId("iptu-nota")).toContainText("IPTU não incluso");
      // Asserção alterada (decisão do Gerente de 13/12/2026, dúvidas do #4733; DEFEITO leve da Pista 3 no #4734): a linha da
      // caução (LINHA_CAUCAO) diz "vistoria de saída".
      await expect(card.locator('[data-taxa="caucao"]')).toContainText("vistoria de saída");
      // únicos não estão dentro da lista do total
      await expect(card.getByTestId("total-mensal").locator('[data-taxa="preparacao"], [data-taxa="saida"]')).toHaveCount(0);
      const txt = await card.innerText();
      // E1119 (ORDEM-DUET-567): a mesma exceção nomeada da t118 — a frase da caução, lida da fonte (REGRA_CAUCAO_BASE),
      // sai antes da guarda; "aluguel" em qualquer outro texto do cartão continua reprovado.
      // Asserção alterada: antes expect(txt).not.toMatch(/aluguel|comiss/i).
      expect(semFraseDaCaucao(txt)).not.toMatch(/aluguel|comiss/i);
    });

    test("390 px: barra fixa mostra o mesmo total e leva ao detalhamento", async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/imoveis/${id}`, { waitUntil: "domcontentloaded" });
      await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
      const totalPagina = num(await page.locator("#cartao-preco").getByTestId("total-por-mes").innerText());
      const barra = page.getByTestId("barra-fixa-imovel");
      await expect(barra).toBeVisible();
      expect(num(await barra.getByTestId("barra-total").innerText())).toBe(totalPagina);
      // Prompt 41: "R$ X/mês · R$ Y em N meses" (sem o "total" solto, a regra do cartão).
      await expect(barra.getByTestId("barra-total")).toContainText("/mês");
      await barra.getByTestId("barra-total").click();
      await expect(page).toHaveURL(/#cartao-preco$/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });

    test("cartão da busca mostra o mesmo total", async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/imoveis/${id}`, { waitUntil: "domcontentloaded" });
      await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
      const totalPagina = num(await page.locator("#cartao-preco").getByTestId("total-por-mes").innerText());
      await page.goto("/buscar?exemplos=1", { waitUntil: "domcontentloaded" });
      await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
      const cartao = page.locator(`a[href="/imoveis/${id}"]`).first();
      // Asserção alterada (E1358, 07/12): o cartão mostra UM total, o da estadia ("R$ Y" + "por N meses"), da mesma função
      // da página (totalDoCartao = total do mês × N). O "R$ X/mês" saiu do cartão: o total do mês da página × N = total do cartão
      // (o cartão arredonda ao real).
      await expect(cartao.getByTestId("cartao-total-mes")).toHaveCount(0);
      const meses = Number((await cartao.getByTestId("cartao-preco-rotulo").innerText()).match(/por (\d+) m[eê]s/)?.[1] ?? NaN);
      expect(meses).toBeGreaterThan(0);
      expect(Math.abs(num(await cartao.getByTestId("cartao-preco-total").innerText()) - totalPagina * meses)).toBeLessThanOrEqual(1);
    });
  });
}
