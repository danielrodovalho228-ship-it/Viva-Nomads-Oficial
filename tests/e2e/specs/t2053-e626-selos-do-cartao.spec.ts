import { test, expect } from "@playwright/test";

/*
  T2053 — E626 (Pista 3; autorizado pelo Gerente em 16/11 como TRAVA DE REGRESSÃO dos selos, cobertura nomeada do item)
  @E626 @ao-vivo-seguro. Regra (estudo de selos aprovado pelo Daniel, 06/11): o cartão da busca mostra no MÁXIMO 2
  pílulas sobre a foto — a 1ª é o nível EM PALAVRA (Essencial, Conforto ou Premium), sem "· vistoriado"; a 2ª é só de
  símbolos, nesta ordem: verificado, preço justo, pets, negociação, cada um com o texto completo em aria-label e title.
  Visitante, só leitura: confere todos os cartões da /buscar, a 390 e a 1280 px.
*/
test.use({ storageState: { cookies: [], origins: [] } });
const NIVEIS = ["Essencial", "Conforto", "Premium"];

for (const largura of [390, 1280] as const) {
  test(`T2053 — E626 a ${largura} px: só o nível em palavra sobre a foto (E1358) @E626 @ao-vivo-seguro`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("card-resultado").first()).toBeVisible({ timeout: 30_000 });
    const cartoes = await page.getByTestId("card-resultado").all();
    expect(cartoes.length).toBeGreaterThan(0);
    let comSelos = 0;
    for (const c of cartoes) {
      const id = await c.getAttribute("data-id");
      const faixa = c.getByTestId("selos-foto");
      if (!(await faixa.count())) continue;
      comSelos++;
      // Asserção alterada (E1358, 07/12): sobre a foto do cartão da busca fica SÓ o nível (1 pílula, em palavra) e o
      // coração; a pílula de símbolos saiu (pets vira chip de texto; preço justo, verificado e negociação ficam na página).
      const nivel = faixa.getByTestId("card-nivel");
      await expect(faixa.getByTestId("selos-simbolos"), `${id}: sem pílula de símbolos`).toHaveCount(0);
      expect(await nivel.count(), `${id}: um nível só`).toBe(1);
      expect(await faixa.getAttribute("data-pilulas"), `${id}: data-pilulas`).toBe("1");
      const t = (await nivel.innerText()).trim();
      expect(NIVEIS, `${id}: nível "${t}"`).toContain(t);
      await expect(faixa, `${id}: sem 'vistoriado' sobre a foto`).not.toContainText(/vistoriad/i);
    }
    test.info().annotations.push({ type: "cartões com selos", description: String(comSelos) });
  });
}
