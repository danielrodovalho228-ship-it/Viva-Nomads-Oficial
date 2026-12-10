import { test, expect, type Page } from "@playwright/test";

/*
  T2353 — E1374, fornada 1: as 404 públicas com o desenho da família da Viva ("caminho"). Visitante, 390 e 1280.
    • 404 do site (/esta-pagina-nao-existe-e1374), do anúncio (/imoveis/nao-existe-e1374) e do avaliador
      (/avaliadores/ZZZ-999): um só desenho, "caminho", à vista, antes do título, com 192×144 px;
    • as cores do desenho são só as da paleta aprovada (tokens ilustra-* e branco); sem sombra nem filtro;
    • nada do desenho antigo (gradiente) e sem rolagem lateral.
*/
const PALETA = ["#0f766e", "#12907f", "#17323f", "#1d6fb8", "#bcd9f5", "#f2a93b", "#ef6f6c", "#2fa84f", "#e8e2d2", "#fdfcf9", "#9db4c0", "#ffffff"];
const rgb = (hex: string) => `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
const CORES = new Set([...PALETA.map(rgb), "none", "rgba(0, 0, 0, 0)"]);

const PAGINAS = [
  ["site", "/esta-pagina-nao-existe-e1374"],
  ["anúncio", "/imoveis/nao-existe-e1374"],
  ["avaliador", "/avaliadores/ZZZ-999"],
] as const;

async function conferir(page: Page, nome: string, largura: number) {
  const desenho = page.locator('svg[data-ilustracao="caminho"]');
  await expect(desenho, `${nome} ${largura}: um desenho "caminho"`).toHaveCount(1);
  await expect(desenho).toBeVisible();
  expect(await page.locator("svg[data-ilustracao]").count(), `${nome} ${largura}: um desenho só`).toBe(1);
  const caixa = (await desenho.boundingBox())!;
  expect(Math.round(caixa.width), `${nome} ${largura}: 192 px de largura`).toBe(192);
  expect(Math.round(caixa.height), `${nome} ${largura}: 144 px de altura`).toBe(144);
  const titulo = (await page.locator("h1").first().boundingBox())!;
  expect(caixa.y + caixa.height, `${nome} ${largura}: o desenho vem antes do título`).toBeLessThanOrEqual(titulo.y);
  const { cores, sombra } = await desenho.evaluate((svg) => {
    const cores = new Set<string>();
    for (const el of svg.querySelectorAll("path, rect, circle, ellipse, line")) {
      const cs = getComputedStyle(el);
      // Uma <line> não tem área: o fill (preto por omissão) não se pinta; conta só o traço.
      if (el.tagName !== "line") cores.add(cs.fill);
      cores.add(cs.stroke);
    }
    const s = getComputedStyle(svg);
    return { cores: [...cores], sombra: [s.filter, s.boxShadow].filter((v) => v && v !== "none") };
  });
  expect(cores.filter((c) => !CORES.has(c)), `${nome} ${largura}: cor fora da paleta`).toEqual([]);
  expect(sombra, `${nome} ${largura}: sem sombra nem filtro`).toEqual([]);
  expect(await page.locator("linearGradient").count(), `${nome} ${largura}: nada do desenho antigo`).toBe(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    `${nome} ${largura}: sem rolagem lateral`
  ).toBeLessThanOrEqual(1);
}

test.describe("T2353 — E1374 fornada 1: 404 com o desenho da família", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  for (const largura of [390, 1280] as const) {
    for (const [nome, url] of PAGINAS) {
      test(`${largura} px — 404 do ${nome}`, async ({ page }) => {
        await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
        const r = await page.goto(url, { waitUntil: "domcontentloaded" });
        expect(r?.status()).toBe(404);
        await conferir(page, nome, largura);
        await page.screenshot({ path: `tests/laboratorio/saida/t2353-404-${nome === "anúncio" ? "anuncio" : nome}-${largura}.png` });
      });
    }
  }
});
