import { test, expect, type Page } from "@playwright/test";

/*
  T2362 — E1374, fornada 4: os cartões de secção com o desenho da família da Viva no lugar do ícone de linha.
  Visitante, 390 e 1280.
    • /para-proprietarios: os 4 cartões de valor abrem com "cidade", "contrato", "dinheiro" e "seguranca" (80×60),
      dentro do cartão e acima do título a 1280 (empilhado), ao lado do título a 390; sem a bolinha do ícone;
    • /empresas: os 3 quadradinhos com "chaves", "contrato" e "conversa" (64×48), centrados acima do texto;
    • /como-funciona: o cartão da Caução abre com "seguranca" (80×60), acima do título;
    • cores só da paleta aprovada, sem sombra nem filtro, sem rolagem lateral.
*/
const PALETA = ["#0f766e", "#12907f", "#17323f", "#1d6fb8", "#bcd9f5", "#f2a93b", "#ef6f6c", "#2fa84f", "#e8e2d2", "#fdfcf9", "#9db4c0", "#ffffff"];
const rgb = (hex: string) => `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
const CORES = new Set([...PALETA.map(rgb), "none", "rgba(0, 0, 0, 0)"]);
const SAIDA = "tests/laboratorio/saida";

async function semRolagemLateral(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
}

async function paletaSemSombra(page: Page, seletor: string) {
  const r = await page.locator(seletor).evaluateAll((svgs) =>
    svgs.map((svg) => {
      const cores: string[] = [];
      for (const el of svg.querySelectorAll("path, rect, circle, ellipse, line")) {
        const cs = getComputedStyle(el);
        if (el.tagName !== "line") cores.push(cs.fill);
        cores.push(cs.stroke);
      }
      const cs = getComputedStyle(svg);
      return { nome: svg.getAttribute("data-ilustracao"), cores, sombra: cs.filter !== "none" || cs.boxShadow !== "none" };
    }),
  );
  for (const d of r) {
    for (const c of d.cores) expect(CORES.has(c), `${d.nome}: cor fora da paleta ${c}`).toBe(true);
    expect(d.sombra, `${d.nome}: sem sombra nem filtro`).toBe(false);
  }
}

/** Um desenho por cartão, do tamanho pedido, dentro do cartão; acima (empilhado) ou à esquerda do título. */
async function conferirCartoes(page: Page, cartoes: string, titulo: string, nomes: string[], w: number, hgt: number, empilhado: boolean) {
  const lista = page.locator(cartoes);
  await expect(lista).toHaveCount(nomes.length);
  for (let i = 0; i < nomes.length; i++) {
    const cartao = lista.nth(i);
    await cartao.scrollIntoViewIfNeeded();
    const desenho = cartao.locator("svg[data-ilustracao]");
    await expect(desenho, `cartão ${i + 1}: um desenho`).toHaveCount(1);
    await expect(desenho).toHaveAttribute("data-ilustracao", nomes[i]);
    await expect(desenho).toBeVisible();
    const d = (await desenho.boundingBox())!;
    const c = (await cartao.boundingBox())!;
    const t = (await cartao.locator(titulo).first().boundingBox())!;
    expect(Math.round(d.width), `${nomes[i]}: largura`).toBe(w);
    expect(Math.round(d.height), `${nomes[i]}: altura`).toBe(hgt);
    expect(d.x >= c.x && d.y >= c.y && d.x + d.width <= c.x + c.width + 0.5 && d.y + d.height <= c.y + c.height + 0.5, `${nomes[i]}: dentro do cartão`).toBe(true);
    if (empilhado) expect(d.y + d.height, `${nomes[i]}: acima do texto`).toBeLessThanOrEqual(t.y);
    else expect(d.x + d.width, `${nomes[i]}: à esquerda do título`).toBeLessThanOrEqual(t.x);
  }
}

test.describe("T2362 — E1374 fornada 4: cartões de secção com o desenho da família", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — /para-proprietarios: os 4 cartões de valor`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto("/para-proprietarios", { waitUntil: "networkidle" });
      const fileira = page.getByTestId("proprietarios-cartoes-valor");
      await expect(fileira).toBeVisible();
      await conferirCartoes(page, '[data-testid="proprietarios-cartoes-valor"] > li', "h2", ["cidade", "contrato", "dinheiro", "seguranca"], 80, 60, largura >= 640);
      expect(await fileira.locator(".bg-sage-100").count(), "sem a bolinha do ícone").toBe(0);
      await paletaSemSombra(page, '[data-testid="proprietarios-cartoes-valor"] svg[data-ilustracao]');
      await semRolagemLateral(page);
      await fileira.scrollIntoViewIfNeeded();
      await fileira.screenshot({ path: `${SAIDA}/t2362-proprietarios-${largura}.png` });
    });

    test(`${largura} px — /empresas: os 3 quadradinhos`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto("/empresas", { waitUntil: "networkidle" });
      const caixas = page.locator("div.rounded-xl.bg-surface-2.p-3");
      await conferirCartoes(page, "div.rounded-xl.bg-surface-2.p-3", "p", ["chaves", "contrato", "conversa"], 64, 48, true);
      for (let i = 0; i < 3; i++) {
        const d = (await caixas.nth(i).locator("svg").boundingBox())!;
        const c = (await caixas.nth(i).boundingBox())!;
        expect(Math.abs(d.x + d.width / 2 - (c.x + c.width / 2)), "centrado no quadradinho").toBeLessThanOrEqual(1);
      }
      await paletaSemSombra(page, "div.rounded-xl.bg-surface-2.p-3 svg[data-ilustracao]");
      await semRolagemLateral(page);
      await caixas.first().locator("..").screenshot({ path: `${SAIDA}/t2362-empresas-${largura}.png` });
    });

    test(`${largura} px — /como-funciona: o cartão da Caução`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto("/como-funciona", { waitUntil: "networkidle" });
      const cartao = page.locator("#garantias div.rounded-xl.border").first();
      await conferirCartoes(page, "#garantias div.rounded-xl.border >> nth=0", "h3", ["seguranca"], 80, 60, true);
      await expect(cartao.locator("h3").first()).toHaveText("Caução (depósito devolvível)");
      await paletaSemSombra(page, "#garantias svg[data-ilustracao]");
      await semRolagemLateral(page);
      await cartao.screenshot({ path: `${SAIDA}/t2362-caucao-${largura}.png` });
    });
  }
});
