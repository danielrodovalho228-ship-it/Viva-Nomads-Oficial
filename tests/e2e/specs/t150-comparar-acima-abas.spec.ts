import { test, expect, type Page } from "@playwright/test";
import { MAX_COMPARAR } from "../../../src/lib/busca/comparar";

/**
 * Ordem 7ffea8c7 — a barra "Comparar" não pode ficar atrás da barra de abas do celular
 * nem colidir com o "Fale com a Viva". 390x844, público.
 * Asserção alterada (E1358, 07/12): a caixinha e a barra "Comparar" saíram da /buscar; a entrada do comparativo mora na
 * página do anúncio (CompararNoAnuncio). Confere-se o mesmo nela: rolada à vista, fica acima das abas e não toca no
 * "Fale com a Viva"; e, na busca, o último cartão segue acima da nav.
 */
// Chave da posição salva do "Fale com a Viva" (flutuante-arrastavel.ts).
const CHAVE = "vivanomads-viva-posicao";

type Caixa = { x: number; y: number; width: number; height: number };
const cruza = (a: Caixa, b: Caixa) => a.y < b.y + b.height && a.y + a.height > b.y && a.x < b.x + b.width && a.x + a.width > b.x;

/** Rola o controle ao meio da tela (sem animação) e devolve a caixa dele. */
async function caixaAVista(page: Page, testid: string): Promise<Caixa> {
  await page.getByTestId(testid).evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
  return (await page.getByTestId(testid).boundingBox())!;
}

/** Os anúncios da busca (links dos cartões). */
async function anunciosDaBusca(page: Page): Promise<string[]> {
  await page.goto("/buscar", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("card-resultado").first()).toBeVisible();
  // Asserção alterada (E1389, decisão do Gerente 10/12, PR #4487): o "Comparar" voltou ao cartão da busca — uma pílula
  // sobre a foto em CADA cartão (pilula-comparar-foto.tsx). Sem nada marcado, a faixa "Comparar (N)" não aparece.
  await expect(page.getByTestId("card-resultado").first().getByTestId("marcar-comparar")).toBeVisible();
  const semPilula = await page
    .getByTestId("card-resultado")
    .evaluateAll((cs) => cs.filter((c) => !c.querySelector('[data-testid="marcar-comparar"][aria-pressed="false"]')).length);
  expect(semPilula, "todo cartão da busca tem a pílula Comparar, desmarcada").toBe(0);
  await expect(page.getByTestId("barra-comparar")).toHaveCount(0);
  return page.getByTestId("card-resultado").evaluateAll((cs) => cs.map((c) => c.querySelector('a[href^="/imoveis/"]')?.getAttribute("href") ?? "").filter(Boolean));
}

test.describe("T150 — Barra Comparar acima das abas (390 px)", () => {
  test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 390, height: 844 } });

  test("marcar 1 e 2 imóveis: barra acima da nav, sem tocar no Fale com a Viva; último cartão acima da nav", async ({ page }) => {
    const hrefs = await anunciosDaBusca(page);
    test.skip(hrefs.length < 2, "menos de 2 imóveis na busca do ambiente");

    // A lista da busca carrega aos poucos: rola até o fim de novo a cada tentativa, até o último cartão assentar.
    const nav = page.getByRole("navigation", { name: "Navegação principal" });
    const navTop = (await nav.boundingBox())!.y;
    await expect
      .poll(
        async () => {
          await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
          // Asserção alterada (E1358, 07/12): o último cartão (não mais a caixinha dele) fica acima da nav.
          return page.getByTestId("card-resultado").last().evaluate((el) => el.getBoundingClientRect().bottom);
        },
        { message: "o último cartão fica acima da nav", timeout: 15_000, intervals: [500] },
      )
      .toBeLessThanOrEqual(navTop);

    // Asserção alterada (E1358, 07/12): anúncio por anúncio (até o limite da comparação), a entrada fica acima da nav e
    // sem tocar no Fale com a Viva.
    const conferir = async (testid: string) => {
      const alvo = await caixaAVista(page, testid);
      const navBox = await nav.boundingBox();
      expect(navBox).not.toBeNull();
      expect(alvo.y + alvo.height).toBeLessThanOrEqual(navBox!.y - 8);
      const viva = page.getByTestId("fale-com-a-viva-raiz");
      if (await viva.isVisible()) expect(cruza((await viva.boundingBox())!, alvo)).toBe(false);
    };
    const total = Math.min(hrefs.length, MAX_COMPARAR);
    for (let i = 0; i < total; i++) {
      await page.goto(hrefs[i], { waitUntil: "domcontentloaded" });
      await page.getByTestId("comparar-anuncio-marcar").click();
      await conferir("comparar-anuncio-marcar");
      if (i > 0) await conferir("comparar-anuncio-abrir");
    }
    await expect(page.getByTestId("comparar-anuncio-abrir")).toContainText(`Comparar (${total})`);
    await page.getByTestId("comparar-anuncio-abrir").click({ trial: true });
  });

  test("Fale com a Viva já arrastado para baixo não cobre a barra Comparar (ordem af3a27e3)", async ({ page }) => {
    await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [CHAVE, JSON.stringify({ lado: "dir", baixo: 20 })]);
    const hrefs = await anunciosDaBusca(page);
    test.skip(hrefs.length < 1, "sem imóveis na busca do ambiente");
    // Asserção alterada (E1358, 07/12): a entrada do comparativo, na página do anúncio, não fica sob o Fale com a Viva.
    await page.goto(hrefs[0], { waitUntil: "domcontentloaded" });
    await page.getByTestId("comparar-anuncio-marcar").click();
    const alvo = await caixaAVista(page, "comparar-anuncio-marcar");
    const viva = page.getByTestId("fale-com-a-viva-raiz");
    if (await viva.isVisible()) expect(cruza((await viva.boundingBox())!, alvo)).toBe(false);
  });
});

test.describe("T150 — home e computador (ordem af3a27e3)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("home 390 px: o Fale com a Viva fica acima da barra de abas", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const viva = page.getByTestId("fale-com-a-viva-raiz");
    test.skip(!(await viva.isVisible()), "Fale com a Viva oculto na home do ambiente");
    const v = (await viva.boundingBox())!;
    const n = (await page.getByRole("navigation", { name: "Navegação principal" }).boundingBox())!;
    expect(v.y + v.height).toBeLessThanOrEqual(n.y);
  });

  test("1280 px: barra Comparar é faixa normal da página (sem fixed/sticky) e sem tocar no Fale com a Viva", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const hrefs = await anunciosDaBusca(page);
    test.skip(hrefs.length < 2, "menos de 2 imóveis na busca do ambiente");
    // Asserção alterada (E1358, 07/12): a entrada do comparativo, na página do anúncio, é faixa normal da página
    // (no fluxo, sem fixed/sticky) e não toca no Fale com a Viva.
    for (const h of hrefs.slice(0, 2)) {
      await page.goto(h, { waitUntil: "domcontentloaded" });
      await page.getByTestId("comparar-anuncio-marcar").click();
    }
    const alvo = page.getByTestId("comparar-anuncio");
    await expect(page.getByTestId("comparar-anuncio-abrir")).toContainText("Comparar (2)");
    await expect(alvo).toHaveCSS("position", "static");
    const caixa = await caixaAVista(page, "comparar-anuncio");
    const viva = page.getByTestId("fale-com-a-viva-raiz");
    if (await viva.isVisible()) expect(cruza((await viva.boundingBox())!, caixa)).toBe(false);
  });
});
