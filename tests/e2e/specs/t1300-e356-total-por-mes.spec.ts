import { test, expect } from "@playwright/test";

/*
  T1300 — E356: TODO cartão da mesma grade tem a linha do total da estadia ("R$ Y em N meses", com 1 mês "R$ X em 1 mês"), para a
  comparação de preço não depender de o vizinho ter ou não estadia mínima plurimensal. 390 e 1280, página pública da busca.
  E899 (Daniel, 13/11): a linha "Total por mês, tudo incluído" (cartao-total-rotulo) saiu do cartão. Quem diz o que o total inclui
  é o aviso curto que fecha a linha do total: "tudo incluído" (contas fixas) ou "água, luz e gás à parte" (contas medidas).
  E1358 (Daniel, 07/12): o cartão mostra UM total a negrito ("R$ Y" + "por N meses[ aprox.]"); a linha repetida
  "Total por N meses…" e o aviso curto saíram do cartão (o aviso fica na página do imóvel). A régua do E356 segue: TODO
  cartão tem o total da estadia, com N meses (com 1 mês, "por 1 mês").
*/
for (const [largura, altura] of [[390, 844], [1280, 900]] as const) {
  test(`a ${largura} px: todo cartão da /buscar mostra o total da estadia com o aviso curto`, { tag: ["@E356", "@ao-vivo-seguro"] }, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    const cartoes = page.getByTestId("cartao-imovel");
    await expect(cartoes.first()).toBeVisible({ timeout: 30_000 });
    const n = await cartoes.count();
    expect(n).toBeGreaterThan(1);
    for (let i = 0; i < Math.min(n, 12); i++) {
      const c = cartoes.nth(i);
      await expect(c.getByTestId("cartao-total-rotulo")).toHaveCount(0);
      // Asserção alterada (E1358, 07/12): sem o aviso curto e sem a linha "Total por N meses…" no cartão; o total da
      // estadia é o "R$ Y" a negrito com o rótulo "por N meses[ aprox.]" (totalDoCartao, a mesma função do I3).
      await expect(c.getByTestId("cartao-aviso")).toHaveCount(0);
      await expect(c.getByTestId("cartao-total-estadia")).toHaveCount(0);
      await expect(c.getByTestId("cartao-preco-total")).toHaveText(/^R\$\s?[\d.]+(,\d{2})?$/);
      await expect(c.getByTestId("cartao-preco-rotulo")).toHaveText(/^por \d+ (mês|meses)( aprox\.)?$/);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  });
}
