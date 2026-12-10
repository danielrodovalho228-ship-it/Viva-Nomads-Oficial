import { test, expect } from "@playwright/test";

/**
 * Rodada da vigia 24/10 (Pista C): falhou no lab completo de bde9c79; reproduzir sozinha no lab-crítico.
 * T267 — D-V da t249 (/buscar a 1280 px: 4 imagens "acima da dobra" sem carregar). Eram a 5ª foto do carrossel dos
 * cartões, escondida pelo corte do cartão. Agora cada cartão só põe na página a foto visível e a próxima; ao passar
 * para a próxima, a seguinte entra. Nenhuma imagem dentro da tela fica sem carregar. 390 e 1280 px.
 */
test.use({ storageState: { cookies: [], origins: [] } });

for (const largura of [390, 1280] as const) {
  test(`${largura}px — /buscar: só a foto visível e a próxima de cada cartão; todas carregadas`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    const cartoes = page.getByTestId("cartao-imovel");
    await expect(cartoes.first()).toBeVisible({ timeout: 25_000 });

    // Asserção alterada (E1358, 07/12): com 3 fotos ou mais o cartão é um mosaico (1 grande + 2 pequenas, sem carrossel);
    // com menos, o carrossel segue e põe na página só a foto visível e a próxima. Só o 1.º cartão pede com prioridade.
    const porCartao = await cartoes.evaluateAll((els) =>
      els.map((el) => ({
        mosaico: el.querySelectorAll('[data-testid="cartao-mosaico"] img').length,
        temMosaico: !!el.querySelector('[data-testid="cartao-mosaico"]'),
        fotos: el.querySelectorAll("[data-fotos] img").length,
        pontos: el.querySelectorAll('[data-testid="cartao-pontos"] span').length,
        prioridade: el.querySelectorAll('img[fetchpriority="high"]').length,
      })),
    );
    expect(porCartao.filter((c) => c.temMosaico).length, "a busca tem cartões com 3+ fotos (mosaico)").toBeGreaterThan(0);
    // Asserção alterada (E1358 reaberto, 09/12): decisão do Daniel — o mosaico vale para todos (1, 2 ou 3 fotos, nunca mais
    // de 3 na página) e o carrossel saiu do cartão.
    for (const c of porCartao) {
      expect(c.temMosaico, "todo cartão com foto é mosaico").toBe(true);
      expect(c.mosaico).toBeGreaterThanOrEqual(1);
      expect(c.mosaico).toBeLessThanOrEqual(3);
      expect(c.fotos + c.pontos, "sem carrossel").toBe(0);
    }
    expect(porCartao.map((c) => c.prioridade > 0), "só o 1.º cartão com prioridade").toEqual(porCartao.map((_, i) => i === 0));

    // Toda imagem que cruza a tela (sem rolar) termina de carregar.
    await expect
      .poll(
        () =>
          page.evaluate(() =>
            Array.from(document.images).filter((im) => {
              const r = im.getBoundingClientRect();
              return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && !(im.complete && im.naturalWidth > 0);
            }).length,
          ),
        { timeout: 8_000 },
      )
      .toBe(0);

    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  });
}
