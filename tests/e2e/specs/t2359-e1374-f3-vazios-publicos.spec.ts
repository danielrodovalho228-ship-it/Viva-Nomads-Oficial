import { test, expect, type Page } from "@playwright/test";

/*
  T2359 — E1374, fornada 3: os vazios públicos com o desenho da família da Viva. Visitante, 390 e 1280.
    • /buscar sem resultado (/buscar?local=Manaus): um só desenho, "busca", 128×96, antes do título; os próximos passos ficam;
    • cidade onde a Viva ainda não opera (/cidades/sao-paulo): "cidade", antes do título;
    • bairro curado sem imóvel (/cidades/uberlandia/martins): "cidade", centrado, antes da frase;
    • controlo: a cidade com imóveis (/cidades/uberlandia) não mostra desenho;
    • cores só da paleta aprovada, sem sombra nem filtro, sem rolagem lateral.
  Os vazios que só abrem com base de dados (cidade operada sem imóvel, polo, "perto de", perfil do proprietário) ficam
  provados pela trava src/lib/e1374-f3-vazios-publicos.test.ts.
*/
const PALETA = ["#0f766e", "#12907f", "#17323f", "#1d6fb8", "#bcd9f5", "#f2a93b", "#ef6f6c", "#2fa84f", "#e8e2d2", "#fdfcf9", "#9db4c0", "#ffffff"];
const rgb = (hex: string) => `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
const CORES = new Set([...PALETA.map(rgb), "none", "rgba(0, 0, 0, 0)"]);

const VAZIOS = [
  ["buscar", "/buscar?local=Manaus", "busca", '[data-testid="busca-vazia-titulo"]', false],
  ["sem-operacao", "/cidades/sao-paulo", "cidade", "h1", false],
  ["bairro", "/cidades/uberlandia/martins", "cidade", '[data-testid="bairro-vazio"] p', true],
] as const;

async function conferir(page: Page, id: string, nome: string, depois: string, centrado: boolean) {
  const desenho = page.locator(`svg[data-ilustracao="${nome}"]`);
  await expect(desenho, `${id}: um desenho "${nome}"`).toHaveCount(1, { timeout: 20_000 });
  await expect(desenho).toBeVisible();
  expect(await page.locator("svg[data-ilustracao]").count(), `${id}: um desenho só`).toBe(1);
  const caixa = (await desenho.boundingBox())!;
  expect(Math.round(caixa.width), `${id}: 128 px`).toBe(128);
  expect(Math.round(caixa.height), `${id}: 96 px`).toBe(96);
  const texto = (await page.locator(depois).first().boundingBox())!;
  expect(caixa.y + caixa.height, `${id}: o desenho antes do texto`).toBeLessThanOrEqual(texto.y);
  if (centrado) expect(Math.abs(caixa.x + caixa.width / 2 - (texto.x + texto.width / 2)), `${id}: centrado com o texto`).toBeLessThanOrEqual(2);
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
  expect(cores.filter((c) => !CORES.has(c)), `${id}: cor fora da paleta`).toEqual([]);
  expect(sombra, `${id}: sem sombra nem filtro`).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${id}: sem rolagem lateral`).toBeLessThanOrEqual(1);
}

test.describe("T2359 — E1374 fornada 3: vazios públicos com o desenho da família", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  for (const largura of [390, 1280] as const) {
    for (const [id, url, nome, depois, centrado] of VAZIOS) {
      test(`${largura} px — ${id}`, async ({ page }) => {
        await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
        const r = await page.goto(url, { waitUntil: "domcontentloaded" });
        expect(r?.status()).toBe(200);
        await conferir(page, `${id} ${largura}`, nome, depois, centrado);
        if (id === "buscar") {
          await expect(page.getByTestId("busca-vazia-ampliar").or(page.getByTestId("busca-vazia-limpar"))).toBeVisible();
        }
        await page.locator(`svg[data-ilustracao="${nome}"]`).scrollIntoViewIfNeeded();
        await page.screenshot({ path: `tests/laboratorio/saida/t2359-${id}-${largura}.png` });
      });
    }
    test(`${largura} px — controlo: a cidade com imóveis não mostra desenho`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await page.goto("/cidades/uberlandia", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("cidade-imoveis")).toBeVisible();
      await expect(page.locator("svg[data-ilustracao]")).toHaveCount(0);
    });
  }
});
