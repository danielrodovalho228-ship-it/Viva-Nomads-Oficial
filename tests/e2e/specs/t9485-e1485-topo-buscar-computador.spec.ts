import { test, expect, type Page } from "@playwright/test";

/**
 * T9485 — E1485: o topo da /buscar no computador. A fileira de filtros ocupava só metade da linha e o resto ficava vazio
 * (a 1280 px: a barra de busca com 32rem fixos, os controles a acabar em 1011 e a lista e o mapa a irem até 1256; a
 * 1024 px os controles passavam da fileira). Só aceito com o topo do tamanho da página, nas larguras de computador:
 *  - a fileira começa onde a lista começa e acaba onde o mapa acaba (a mesma caixa da página);
 *  - o último controle encosta na borda direita da fileira (nada de vazio à direita, nada a passar dela);
 *  - a barra de busca começa na margem da lista e cresce até aos controles;
 *  - sem rolagem lateral da página;
 *  - E1489: uma busca só na página (um campo "Para onde você vai?", nenhum campo de busca no cabeçalho).
 * Sem login nem banco: exemplos da casa (/buscar?exemplos=1).
 */
const LARGURAS = [1024, 1280, 1440, 1920];

type Caixa = { esq: number; dir: number };
const caixa = (p: Page, id: string): Promise<Caixa> =>
  p.getByTestId(id).evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { esq: Math.round(r.left), dir: Math.round(r.right) };
  });

for (const largura of LARGURAS) {
  test(`E1485: o topo da /buscar ocupa a linha inteira a ${largura} px @chave-build`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 900 });
    await page.goto("/buscar?exemplos=1");
    await expect(page.getByTestId("linha-pilulas")).toBeVisible();
    await expect(page.getByTestId("busca-mapa")).toBeVisible();

    const linha = await caixa(page, "linha-pilulas");
    const barra = await caixa(page, "barra-busca");
    const controles = await caixa(page, "linha-controles");
    const lista = await caixa(page, "busca-lista");
    const mapa = await caixa(page, "busca-mapa");
    const ultimo = await page.getByTestId("linha-controles").evaluate((e) =>
      Math.max(...[...e.children].filter((c) => c.getBoundingClientRect().width > 0).map((c) => Math.round(c.getBoundingClientRect().right)))
    );

    expect(Math.abs(linha.esq - lista.esq), `fileira começa na margem da lista (${linha.esq} x ${lista.esq})`).toBeLessThanOrEqual(1);
    expect(Math.abs(linha.dir - mapa.dir), `fileira acaba onde o mapa acaba (${linha.dir} x ${mapa.dir})`).toBeLessThanOrEqual(1);
    expect(Math.abs(ultimo - linha.dir), `último controle encosta na borda da fileira (${ultimo} x ${linha.dir})`).toBeLessThanOrEqual(1);
    expect(Math.abs(barra.esq - lista.esq), "a barra de busca começa na margem da lista").toBeLessThanOrEqual(1);
    expect(controles.esq - barra.dir, "a barra cresce até aos controles (só o espaço entre eles)").toBeLessThanOrEqual(16);
    expect(barra.dir - barra.esq, "a barra nunca fica estreita demais").toBeGreaterThanOrEqual(320);

    const rolaDeLado = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(rolaDeLado, "sem rolagem lateral").toBe(false);

    await expect(page.getByTestId("barra-abrir")).toHaveCount(1);
    await expect(page.locator('input[type="search"], [role="search"]')).toHaveCount(0);
  });
}
