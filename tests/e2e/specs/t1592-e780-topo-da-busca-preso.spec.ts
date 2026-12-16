import { test, expect } from "@playwright/test";

/**
 * T1592 — GUARDA DO E780 (#3611, merge na main em 09/11): no celular, o topo da /buscar fica PRESO e inteiro — a faixa de
 * filtros (chips + Mais filtros · Ordenar · Mapa) é um contêiner `sticky` logo abaixo do cabeçalho fixo e a contagem rola por
 * baixo dela. No computador (lg+) a faixa segue no fluxo. Sem login nem banco (exemplos da casa em /buscar?exemplos=1).
 * 390 px: sticky; com a página rolada (900 e 2000 px) a faixa continua inteira na tela, encostada no topo da janela
 * (y = 0, desde o E1404, sem o cabeçalho do site no celular; rever quando o E1461 repuser a barra) e sem nada por cima,
 * na mesma posição nas duas rolagens, sem salto; a linha da contagem NÃO está dentro da faixa. 1280 px: static.
 */
test.describe("T1592 — E780: topo da /buscar preso no celular, no fluxo no computador", () => {
  test("390 px: faixa de filtros sticky, inteira e na mesma posição com a página rolada", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/buscar?exemplos=1", { waitUntil: "domcontentloaded" });
    const topo = page.getByTestId("busca-topo-fixo");
    await expect(topo).toBeVisible({ timeout: 30_000 });
    expect(await topo.evaluate((e) => getComputedStyle(e).position)).toBe("sticky");

    // A contagem rola por baixo: não está dentro do trecho preso.
    expect(await topo.getByTestId("linha-contagem").count()).toBe(0);

    const altura = await page.evaluate(() => document.documentElement.scrollHeight);
    test.skip(altura < 2600, `a página tem só ${altura}px: não dá para rolar 2000 px e provar o trecho preso`);

    const posicoes: number[] = [];
    for (const y of [900, 2000]) {
      await page.evaluate((v) => window.scrollTo(0, v), y);
      await page.waitForTimeout(250);
      const caixa = await topo.boundingBox();
      expect(caixa, "a faixa tem caixa").not.toBeNull();
      // Inteira na tela: começa dentro da janela e termina antes do pé dela.
      expect(caixa!.y).toBeGreaterThanOrEqual(0);
      expect(caixa!.y + caixa!.height).toBeLessThanOrEqual(844);
      // Duas asserções, cada uma com a sua força (junção do #4618 com o #4570, 12/12):
      // (a) POSIÇÃO — Asserção alterada (E1461, Daniel 12/12): o topo público voltou ao celular; a faixa prende-se logo
      //     abaixo dele (top-18, 72 px), como antes do E1404. (No E1404/E1405 a faixa encostava no topo da janela: y = 0;
      //     o #4570 avisava que o E1461 obrigava a rever este y.)
      expect(Math.round(caixa!.y), "a faixa fica logo abaixo do topo público (E1461)").toBe(72);
      // (b) NADA POR CIMA — do #4570 (Pista 3, 11/12), sem mudança: a faixa inteira e à vista, e o toque na borda de cima
      //     dela chega nela (e não num cabeçalho ou aviso fixo que a tape). O "topo-publico escondido" do #4570 sai: com o
      //     E1461 ele está à vista, por cima da faixa e não sobre ela, e é isso que este toque prova.
      const tapada = await topo.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const t = document.elementFromPoint(r.left + r.width / 2, r.top + 2);
        return t && (t === el || el.contains(t)) ? null : (t ? `${t.tagName.toLowerCase()}${t.getAttribute("data-testid") ? `[data-testid=${t.getAttribute("data-testid")}]` : ""}` : "fora da tela");
      });
      expect(tapada, "nada fica por cima da borda de cima da faixa presa").toBeNull();
      posicoes.push(Math.round(caixa!.y));
    }
    expect(Math.abs(posicoes[0] - posicoes[1]), `a faixa não salta entre rolagens (${posicoes.join(" → ")})`).toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("1280 px: a faixa segue no fluxo (static)", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/buscar?exemplos=1", { waitUntil: "domcontentloaded" });
    const topo = page.getByTestId("busca-topo-fixo");
    await expect(topo).toBeVisible({ timeout: 30_000 });
    expect(await topo.evaluate((e) => getComputedStyle(e).position)).toBe("static");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
