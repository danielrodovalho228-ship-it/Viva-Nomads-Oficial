import { test, expect, type Page } from "@playwright/test";

/*
  T2393 — E1405 (renumerada de T2391 por decisão do Gerente, 11/12: o 2391 fica com o #4549) (achado do Daniel no uso real; "antes" da Pista 3, ordem 2384): na /buscar do celular, a pílula flutuante
  "Mapa | N imóveis" tapava o primeiro cartão logo na carga (48 px em produção a 390 × 844, por cima do preço) e, ao rolar,
  o cartão passava por baixo da faixa presa sem nenhuma borda — a barra parecia flutuar em cima dele.
  Depois:
   - a pílula só aparece quando já não tapa o primeiro cartão (na carga fica escondida se o tapasse; aparece assim que o
     cartão passa acima dela) — em nenhuma posição de rolagem um elemento flutuante fica por cima do primeiro cartão;
   - a faixa presa ganha a borda de baixo (cinza do contorno) quando está presa: o cartão passa por baixo de uma barra, não de uma pílula solta.
  Deslogada, 390 × 844 e 390 × 667 (celular pequeno). No computador (1280) nada flutua sobre a lista.
*/
type Caixa = { top: number; bottom: number; left: number; right: number };

async function caixa(page: Page, sel: string): Promise<Caixa | null> {
  return page.evaluate((s) => {
    const el = document.querySelector(s) as HTMLElement | null;
    if (!el) return null;
    const st = getComputedStyle(el);
    if (st.display === "none" || st.visibility === "hidden" || Number(st.opacity) === 0) return null;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
  }, sel);
}

const cruza = (a: Caixa, b: Caixa) => Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) * (Math.min(a.right, b.right) > Math.max(a.left, b.left) ? 1 : 0);

const PILULA = '[data-testid="pilula-mapa-flutuante"]';
const CARTAO = '[data-testid="card-resultado"]';

for (const altura of [844, 667]) {
  test.describe(`T2393 — E1405 a 390 × ${altura}`, () => {
    test.use({ viewport: { width: 390, height: altura }, isMobile: true, hasTouch: true });

    test("a pílula do mapa nunca fica por cima do primeiro cartão; aparece assim que o cartão passa", async ({ page }) => {
      await page.goto("/buscar", { waitUntil: "domcontentloaded" });
      await expect(page.locator(CARTAO).first()).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(800);
      const medidas: string[] = [];
      // De 50 em 50 px, como a Pista 3 mediu (ordens 2384/2385): na carga e ao rolar até o cartão sair por cima.
      for (let y = 0; y <= 700; y += 50) {
        await page.evaluate((v) => window.scrollTo(0, v), y);
        await page.waitForTimeout(400);
        const c = await caixa(page, CARTAO);
        const p = await caixa(page, PILULA);
        const sobre = c && p ? cruza(c, p) : 0;
        medidas.push(`y=${y}: cartão ${c ? `${Math.round(c.top)}–${Math.round(c.bottom)}` : "—"}, pílula ${p ? `${Math.round(p.top)}–${Math.round(p.bottom)}` : "escondida"}, por cima ${Math.round(sobre)} px`);
        expect(sobre, medidas.join("\n")).toBe(0);
        // Asserção alterada (E1461, Daniel 12/12): o topo público voltou ao celular. Em cima, só as barras presas passam por
        // cima do cartão: o topo (preso no 0) e a faixa, presa logo abaixo dele (72 px) — sem fresta entre os dois.
        // Antes (E1404 + E1405): o topo público não existia a 390 e não podia cruzar o cartão.
        const topo = await caixa(page, '[data-testid="topo-publico"]');
        expect(topo, `y=${y}: o topo público no celular`).not.toBeNull();
        // O aviso de pré-lançamento (aviso-testes, quando ligado) fica por cima do topo e rola com a página: o topo encosta
        // no fim dele e, quando ele sai de vista, fica preso no 0.
        const aviso = await caixa(page, '[data-testid="aviso-testes"]');
        const alto = Math.max(0, Math.round(aviso?.bottom ?? 0));
        expect(Math.round(topo!.top), `y=${y}: o topo preso no alto (abaixo do aviso, se houver)`).toBe(alto);
        const faixa = await caixa(page, '[data-testid="busca-topo-fixo"]');
        if (faixa && faixa.top < topo!.bottom + 1) expect(Math.round(faixa.top), `y=${y}: a faixa presa logo abaixo do topo`).toBe(Math.round(topo!.top) + 72); // top-18 (72 px), por cima do fio de 1 px do topo, como antes do E1404
      }
      // Depois de o primeiro cartão passar, a porta do mapa está à vista (a pílula não some de vez).
      const c = (await page.locator(CARTAO).first().boundingBox())!;
      await page.evaluate((v) => window.scrollBy(0, v), c.y + c.height);
      await expect(page.locator(PILULA)).toBeVisible();
      await expect(page.locator(PILULA)).toHaveAttribute("data-escondida", "0");
      console.log(`T2393 390×${altura}\n${medidas.join("\n")}`);
    });

    test("a faixa presa tem borda quando o cartão passa por baixo dela", async ({ page }) => {
      await page.goto("/buscar", { waitUntil: "domcontentloaded" });
      await expect(page.locator(CARTAO).first()).toBeVisible({ timeout: 30_000 });
      const faixa = page.getByTestId("busca-topo-fixo");
      await expect(faixa).toHaveAttribute("data-presa", "0");
      await page.evaluate(() => window.scrollTo(0, 300));
      await expect(faixa).toHaveAttribute("data-presa", "1");
      const borda = () => faixa.evaluate((el) => { const s = getComputedStyle(el); return { w: s.borderBottomWidth, cor: s.borderBottomColor }; });
      const presa = await borda();
      expect(presa.w, "a faixa presa tem a borda de baixo").toBe("1px");
      expect(presa.cor, "a borda presa é visível (não transparente)").not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(faixa).toHaveAttribute("data-presa", "0");
      const solta = await borda();
      expect(solta.w, "a mesma espessura solta: prender não empurra a lista").toBe("1px");
      expect(solta.cor, "solta, a borda não se vê").toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    });

    // Pista 3 (ordem 2400): a borda também tem de nascer certa. Recarregada a página já rolada (o navegador devolve a
    // rolagem), a faixa está presa desde a primeira pintura — sem esperar o primeiro gesto de rolar.
    test("recarregada já rolada, a faixa nasce presa e com a borda", async ({ page }) => {
      await page.goto("/buscar", { waitUntil: "domcontentloaded" });
      await expect(page.locator(CARTAO).first()).toBeVisible({ timeout: 30_000 });
      await page.evaluate(() => window.scrollTo(0, 300));
      await expect(page.getByTestId("busca-topo-fixo")).toHaveAttribute("data-presa", "1");
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.locator(CARTAO).first()).toBeVisible({ timeout: 30_000 });
      await expect.poll(() => page.evaluate(() => window.scrollY), { message: "o navegador devolveu a rolagem" }).toBeGreaterThan(0);
      const faixa = page.getByTestId("busca-topo-fixo");
      await expect(faixa, "sem rolar de novo, a faixa já está presa").toHaveAttribute("data-presa", "1");
      const cor = await faixa.evaluate((el) => getComputedStyle(el).borderBottomColor);
      expect(cor, "e a borda já se vê").not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    });
  });
}

test.describe("T2393 — E1405 a 1280", () => {
  test.use({ viewport: { width: 1280, height: 900 } });
  test("no computador nada flutua por cima do primeiro cartão", async ({ page }) => {
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    await expect(page.locator(CARTAO).first()).toBeVisible({ timeout: 30_000 });
    expect(await caixa(page, PILULA)).toBeNull();
    const c = (await caixa(page, CARTAO))!;
    for (const s of ['[data-testid="busca-topo-fixo"]', '[data-testid="topo-publico"]', '[data-testid="aviso-testes"]']) {
      const e = await caixa(page, s);
      if (e) expect(cruza(c, e), s).toBe(0);
    }
  });
});
