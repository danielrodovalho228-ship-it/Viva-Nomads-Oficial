import { test, expect } from "@playwright/test";

/*
  T2279 — H17, mordida da Pista 3 (05/12): em /para-proprietarios, a foto do "Publicamos para você" NÃO se renderiza no
  celular (antes estava escondida com tamanho zero, nunca carregava e a t112 acusava "não carregou"); no computador, carrega.
  Delta da mordida (05/12): H4b — o título e o texto de cada cartão de valor, levados à vista a 390 e a 1280, têm altura
  de linha, não são cortados por nenhum antepassado e são o que está no ponto; H5b — um só link para os pedidos na
  página inteira (qualquer forma do endereço), dentro do cartão dos pedidos.
  Delta da t2279 (Pista 3, ORDEM-DUET-1981): o corte mede-se até ao corpo da página (não pára na lista) e a visibilidade
  verifica-se SEM rolar os contentores — visibilidade nativa e fração de interseção. Morrem o H4h (a lista com 1 px de
  altura e o resto cortado) e o H4j (um embrulho cortado à volta dos cartões, na página).
*/
test.use({ storageState: { cookies: [], origins: [] } });

test("390 px: a faixa do Publicamos não tem foto nenhuma (nenhum <img>)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/para-proprietarios", { waitUntil: "networkidle" });
  const faixa = page.getByTestId("proprietarios-publicamos");
  await expect(faixa).toBeVisible();
  await expect(faixa.locator("img")).toHaveCount(0);
  await expect(page.getByTestId("proprietarios-publicamos-foto")).toHaveAttribute("data-foto-desenhada", "nao");
});

test("1280 px: a foto do Publicamos é desenhada e carrega", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/para-proprietarios", { waitUntil: "networkidle" });
  const foto = page.getByTestId("proprietarios-publicamos-foto");
  await expect(foto).toHaveAttribute("data-foto-desenhada", "sim");
  const img = foto.locator("img");
  await expect(img).toHaveCount(1);
  await img.scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), { timeout: 15_000 }).toBe(true);
});

for (const largura of [390, 1280] as const) {
  test(`H4b/H5b a ${largura} px: o texto dos cartões mostrado por inteiro; um só link dos pedidos, no cartão dele`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    await page.goto("/para-proprietarios", { waitUntil: "networkidle" });
    const cartoes = page.getByTestId("proprietarios-cartoes-valor").locator(":scope > li");
    await expect(cartoes).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      for (const sel of ["h2", "p"]) {
        const el = cartoes.nth(i).locator(sel).first();
        // Delta da t2279 (ORDEM-DUET-1981, mordida do 4405: H4h/H4j): só a PÁGINA rola até ao texto — nunca os contentores
        // (o scrollIntoView rolava o próprio contentor cortado até o texto ficar no meio do píxel visível e passava).
        // O texto fica no MEIO do ecrã (longe do cabeçalho fixo e da barra de baixo do celular).
        await el.evaluate((e) => {
          const r = e.getBoundingClientRect();
          // "instant": a página tem rolagem suave, e a medida abaixo não pode apanhar a página a meio do caminho.
          window.scrollTo({ top: Math.max(0, r.top + window.scrollY - (window.innerHeight - r.height) / 2), behavior: "instant" });
        });
        const medida = await el.evaluate(async (e) => {
          const r = e.getBoundingClientRect();
          const linha = parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.2;
          // Corte: QUALQUER antepassado até ao corpo da página (a lista, o embrulho na página…) com overflow que não é
          // visível e que não contém o texto inteiro.
          let cortado = false;
          for (let a = e.parentElement; a && a !== document.documentElement; a = a.parentElement) {
            const cs = getComputedStyle(a);
            if (cs.overflow !== "visible" || cs.overflowY !== "visible" || cs.clipPath !== "none") {
              const q = a.getBoundingClientRect();
              if (q.top > r.top + 0.5 || q.bottom < r.bottom - 0.5 || q.left > r.left + 0.5 || q.right < r.right - 0.5) cortado = true;
            }
          }
          // A visibilidade nativa (display, visibility, opacidade, content-visibility) e a fração do texto que o navegador
          // de facto mostra no ecrã, já com os cortes de todos os antepassados.
          const meio = document.elementFromPoint(r.left + Math.min(8, r.width / 2), r.top + r.height / 2);
          const visivel = e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, contentVisibilityAuto: true });
          const fracao = await new Promise<number>((ok) => {
            const o = new IntersectionObserver((entradas) => {
              o.disconnect();
              ok(entradas[0].intersectionRatio);
            });
            o.observe(e);
          });
          return { altura: r.height, linha, interno: e.scrollHeight - e.clientHeight, cortado, visivel, fracao, noPonto: !!meio && e.contains(meio) };
        });
        const nome = `cartão ${i + 1}, ${sel}`;
        expect(medida.altura, `${nome}: pelo menos uma linha de altura`).toBeGreaterThanOrEqual(medida.linha - 1);
        expect(medida.interno, `${nome}: nada escondido dentro dele`).toBeLessThanOrEqual(1);
        expect(medida.cortado, `${nome}: nenhum antepassado o corta`).toBe(false);
        expect(medida.noPonto, `${nome}: é ele que está na tela`).toBe(true);
        expect(medida.visivel, `${nome}: visível para o navegador`).toBe(true);
        expect(medida.fracao, `${nome}: inteiro no ecrã (fração mostrada)`).toBeGreaterThanOrEqual(0.99);
      }
    }
    const links = page.locator('a[href*="pedidos-cidade"]');
    await expect(links).toHaveCount(1);
    await expect(page.getByTestId("proprietarios-pedidos-cidade").locator('a[href*="pedidos-cidade"]')).toHaveCount(1);
  });
}
