import { test, expect } from "@playwright/test";

/*
  T2057 — E744 (Pista 3; autorizado pelo Gerente em 16/11) @E744 @ao-vivo-seguro
  Regra (E744/E756, regra única): o cartão lateral da página do imóvel diz o MESMO total que o cartão da busca — o
  "/mês" e o resumo da estadia ("R$ X em N meses"), também com 1 mês.
  Enquadramento do Gerente: se este spec apanhar defeitos, eles vão para a triagem da Fable, não são correção dela.
  Visitante, só leitura: os 6 primeiros cartões da /buscar.
*/
test.use({ storageState: { cookies: [], origins: [] } });
const limpo = (s: string) => s.replace(/[·\s]+/g, " ").trim();

test.describe("T2057 — E744: o total do cartão lateral = o do cartão da busca @E744 @ao-vivo-seguro", () => {
  test("para os 6 primeiros anúncios, /mês e resumo da estadia iguais na busca e na página", async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("card-resultado").first()).toBeVisible({ timeout: 30_000 });
    // Asserção alterada (E1358, 07/12): o cartão da busca mostra só o total da estadia ("R$ Y" + "por N meses"; com 1 mês,
    // "por 1 mês"), sem o "/mês" e sem a linha "Total por N meses…". A regra única segue: a página diz o MESMO total
    // (mesma duração; o cartão arredonda ao real), e o total = /mês da página × N.
    const amostra: { href: string; total: number; meses: number }[] = [];
    const num = (x: string) => Number(x.replace(/^R\$\s?/, "").replace(/\./g, "").replace(",", "."));
    for (const c of (await page.getByTestId("card-resultado").all()).slice(0, 6)) {
      const href = await c.locator('a[href^="/imoveis/"]').first().getAttribute("href");
      await expect(c.getByTestId("cartao-total-mes")).toHaveCount(0);
      await expect(c.getByTestId("cartao-total-estadia")).toHaveCount(0);
      const total = num(limpo(await c.getByTestId("cartao-preco-total").first().innerText()));
      const meses = Number(limpo(await c.getByTestId("cartao-preco-rotulo").first().innerText()).match(/por (\d+) m[eê]s/)?.[1] ?? NaN);
      amostra.push({ href: href!, total, meses });
    }
    for (const a of amostra) {
      await page.goto(a.href, { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("cartao-lateral-mes").first()).toBeVisible({ timeout: 30_000 });
      const mes = num(limpo(await page.getByTestId("cartao-lateral-mes").first().innerText()).replace(/\/mês$/, ""));
      const estadia = limpo(await page.getByTestId("cartao-lateral-estadia").first().innerText());
      // Asserção alterada (A20, 16/12): a caixa do anúncio e a barra do celular dizem "Valor por N meses/dias: R$ X" (o mesmo número, sem a palavra "Total"; o total da estadia, com as limpezas, vem logo por baixo).
      const i3 = /^Valor por (\d+) (?:mês|meses): R\$ ([\d.]+(?:,\d{2})?)(?: aprox\.)?$/.exec(estadia);
      expect(i3, `${a.href}: total da página ${estadia}`).not.toBeNull();
      expect(Number(i3![1]), `${a.href}: duração cartão = página`).toBe(a.meses);
      expect(num(i3![2]), `${a.href}: total da página = /mês × N`).toBe(mes * a.meses);
      expect(Math.abs(num(i3![2]) - a.total), `${a.href}: total cartão = página`).toBeLessThanOrEqual(1);
    }
  });
});
