import { test, expect, type Page, type Locator } from "@playwright/test";

/* ENSAIO (nunca mergear) — ORDEM-DUET-1935, varredura do E1338: imagens preguiçosas dentro de caixas que rolam de lado.
   Para cada sítio, a 390 e a 1280: (pre) a imagem fora do ecrã já carregou sem rolar? (pos) depois de rolar a caixa até ela,
   carrega em até 10 s? O "pos" falhado é defeito para quem usa; o "pre" é o critério da t914 (E1337). */

async function estado(img: Locator) {
  return img.evaluate((im: HTMLImageElement) => ({ ok: im.complete && im.naturalWidth > 0, loading: im.loading, src: (im.currentSrc || im.src).slice(-60) }));
}

async function sondar(page: Page, sitio: string, caixa: Locator, imgs: Locator, w: number) {
  await expect(caixa).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(3000);
  const n = await imgs.count();
  for (let i = 0; i < n; i++) {
    const img = imgs.nth(i);
    const fora = await img.evaluate((im, cx) => {
      const r = im.getBoundingClientRect();
      const c = (cx as HTMLElement).getBoundingClientRect();
      return r.left >= c.right - 1 || r.right <= c.left + 1;
    }, await caixa.elementHandle());
    const pre = await estado(img);
    await img.evaluate((im) => {
      let el: HTMLElement | null = im.parentElement;
      while (el && !(el.scrollWidth > el.clientWidth + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowX))) el = el.parentElement;
      if (el) el.scrollLeft += im.getBoundingClientRect().left - el.getBoundingClientRect().left;
    });
    let pos = false;
    try {
      await expect.poll(async () => (await estado(img)).ok, { timeout: 10_000 }).toBe(true);
      pos = true;
    } catch {}
    console.log(`SONDA|${sitio}|${w}|img${i}|fora=${fora}|pre=${pre.ok}|pos=${pos}|loading=${pre.loading}|${pre.src}`);
    expect.soft(pos, `${sitio} ${w} img${i}: carrega depois de rolar`).toBe(true);
  }
  return n;
}

for (const w of [390, 1280] as const) {
  test.describe(`E1338 a ${w}`, () => {
    test.use({ viewport: { width: w, height: 900 } });

    test(`S1 cartão (fotos-cartao) em /buscar`, async ({ page }) => {
      await page.goto("/buscar", { waitUntil: "networkidle" });
      const caixas = page.locator("[data-fotos]");
      await expect(caixas.first()).toBeVisible({ timeout: 30_000 });
      const total = await caixas.count();
      let alvo = -1;
      for (let i = 0; i < total; i++) if ((await caixas.nth(i).locator("img, [data-foto-depois]").count()) > 1) { alvo = i; break; }
      console.log(`SONDA|S1|${w}|cartoes=${total}|alvo=${alvo}`);
      test.skip(alvo < 0, "nenhum cartão com mais de uma foto");
      const caixa = caixas.nth(alvo);
      await caixa.scrollIntoViewIfNeeded();
      // rola foto a foto: cada passo faz nascer a seguinte (i > ativo + 1 fica como espaço)
      const nFotos = await caixa.locator("img, [data-foto-depois]").count();
      for (let k = 1; k < nFotos; k++) {
        const img = caixa.locator("img").nth(k);
        if ((await img.count()) === 0) { console.log(`SONDA|S1|${w}|img${k}|nao-nasceu`); break; }
        const pre = await estado(img);
        await caixa.evaluate((el, kk) => { el.scrollLeft = kk * el.clientWidth; }, k);
        let pos = false;
        try { await expect.poll(async () => (await estado(img)).ok, { timeout: 10_000 }).toBe(true); pos = true; } catch {}
        console.log(`SONDA|S1|${w}|img${k}|pre=${pre.ok}|pos=${pos}|loading=${pre.loading}|${pre.src}`);
        expect.soft(pos, `S1 ${w} img${k}: carrega depois de rolar`).toBe(true);
      }
    });

    test(`S2 galeria do celular em /imoveis/ube-001`, async ({ page }) => {
      await page.goto("/imoveis/ube-001", { waitUntil: "networkidle" });
      const galeria = page.getByTestId("galeria-celular");
      test.skip(w !== 390 || (await galeria.count()) === 0, "galeria do celular só abaixo de md");
      const caixa = galeria.locator("> div").first();
      await sondar(page, "S2", caixa, caixa.locator("img"), w);
    });

    test(`S3 faixa de categorias em /parceiros/buscar`, async ({ page }) => {
      await page.goto("/parceiros/buscar", { waitUntil: "networkidle" });
      const img1 = page.locator("ul img").first();
      test.skip((await img1.count()) === 0, "sem faixa com fotos");
      const caixa = page.locator("ul", { has: page.locator("img") }).first();
      await sondar(page, "S3", caixa, caixa.locator("img"), w);
    });

    test(`C0 controlo: /comparar (E1337 corrigido)`, async ({ page }) => {
      await page.goto("/comparar?comparar=ube-001,ube-002,ube-003", { waitUntil: "networkidle" });
      test.skip((await page.getByTestId("comparar-vazio").count()) > 0, "sem anúncios de exemplo");
      const caixa = page.getByTestId("comparar-rolagem");
      await sondar(page, "C0", caixa, caixa.locator("img"), w);
    });
  });
}
