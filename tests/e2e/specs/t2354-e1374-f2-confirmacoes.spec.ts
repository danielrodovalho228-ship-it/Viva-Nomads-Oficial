import { test, expect, type Page } from "@playwright/test";

/*
  T2354 — E1374, fornada 2: as confirmações públicas com o desenho da família da Viva. Visitante, 390 e 1280.
    • e-mail confirmado (/auth/pronto): um só desenho, "confirmado", 128×96 px, antes do título, sem o visto de linha;
    • alerta de busca desligado (/alerta-busca/desligar?ok=1): um só desenho, "busca", 128×96 px, antes do texto;
    • as cores são só as da paleta aprovada (tokens ilustra-* e branco); sem sombra nem filtro; sem rolagem lateral.
*/
const PALETA = ["#0f766e", "#12907f", "#17323f", "#1d6fb8", "#bcd9f5", "#f2a93b", "#ef6f6c", "#2fa84f", "#e8e2d2", "#fdfcf9", "#9db4c0", "#ffffff"];
const rgb = (hex: string) => `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
const CORES = new Set([...PALETA.map(rgb), "none", "rgba(0, 0, 0, 0)"]);

const PAGINAS = [
  ["pronto", "/auth/pronto", "confirmado", "h1"],
  ["alerta", "/alerta-busca/desligar?ok=1", "busca", '[data-testid="alerta-desligado"]'],
] as const;

async function conferir(page: Page, nome: string, desenhoNome: string, depois: string, largura: number) {
  const desenho = page.locator(`svg[data-ilustracao="${desenhoNome}"]`);
  await expect(desenho, `${nome} ${largura}: um desenho "${desenhoNome}"`).toHaveCount(1);
  await expect(desenho).toBeVisible();
  expect(await page.locator("svg[data-ilustracao]").count(), `${nome} ${largura}: um desenho só`).toBe(1);
  const caixa = (await desenho.boundingBox())!;
  expect(Math.round(caixa.width), `${nome} ${largura}: 128 px de largura`).toBe(128);
  expect(Math.round(caixa.height), `${nome} ${largura}: 96 px de altura`).toBe(96);
  const texto = (await page.locator(depois).first().boundingBox())!;
  expect(caixa.y + caixa.height, `${nome} ${largura}: o desenho vem antes do texto`).toBeLessThanOrEqual(texto.y);
  const { cores, sombra } = await desenho.evaluate((svg) => {
    const cores = new Set<string>();
    for (const el of svg.querySelectorAll("path, rect, circle, ellipse, line")) {
      const cs = getComputedStyle(el);
      if (el.tagName !== "line") cores.add(cs.fill);
      cores.add(cs.stroke);
    }
    const s = getComputedStyle(svg);
    return { cores: [...cores], sombra: [s.filter, s.boxShadow].filter((v) => v && v !== "none") };
  });
  expect(cores.filter((c) => !CORES.has(c)), `${nome} ${largura}: cor fora da paleta`).toEqual([]);
  expect(sombra, `${nome} ${largura}: sem sombra nem filtro`).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    `${nome} ${largura}: sem rolagem lateral`
  ).toBeLessThanOrEqual(1);
}

test.describe("T2354 — E1374 fornada 2: confirmações com o desenho da família", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  for (const largura of [390, 1280] as const) {
    for (const [nome, url, desenho, depois] of PAGINAS) {
      test(`${largura} px — ${nome}`, async ({ page }) => {
        await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
        const r = await page.goto(url, { waitUntil: "domcontentloaded" });
        expect(r?.status()).toBe(200);
        await conferir(page, nome, desenho, depois, largura);
        await page.screenshot({ path: `tests/laboratorio/saida/t2354-${nome}-${largura}.png` });
      });
    }
  }
});
