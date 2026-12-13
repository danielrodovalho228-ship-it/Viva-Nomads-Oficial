import { test, expect, type Page } from "@playwright/test";

/*
  T2359 — E1373: a pílula flutuante "Mapa | N imóveis" da /buscar no celular (especificação aprovada do E1358). Visitante.
    1. 390 e 360 px (toque): com a lista à vista, a pílula flutua no centro, acima da barra de abas, com "Mapa" e o MESMO
       número da linha da contagem; ≥ 44 px de toque, inteira na janela, sem cruzar a barra de abas nem o "Fale com a
       Viva", sem rolagem lateral; continua à vista depois de rolar; o toque abre a vista do mapa (mapa + folha), a
       pílula sai e o "Lista" entra no mesmo lugar; o "Lista" devolve a lista e a pílula. No fim da página a pílula não
       tapa o rodapé.
    2. 768 px: a mesma pílula (abaixo do lg o mapa não está ao lado da lista), sem tapar o rodapé.
    3. 1280 px: sem a pílula (o mapa já está ao lado da lista); fica o botão Mapa da fila.
    Em todas as larguras abaixo do lg, o botão Mapa da fila de filtros não aparece e a pílula é branca com contorno
    (decisões do Gerente, 09/12).
    4. Busca vazia (?preco=300): sem a pílula.
*/
const SAIDA = "tests/laboratorio/saida";

const caixa = (page: Page, seletor: string) =>
  page.evaluate((s) => document.querySelector(s)?.getBoundingClientRect().toJSON() as DOMRect | undefined, seletor);
const cruzam = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

async function numeroDaContagem(page: Page) {
  const titulo = (await page.getByTestId("titulo-busca").innerText()).trim();
  const m = titulo.match(/^(\d+) (imóvel|imóveis)\b/);
  expect(m, `linha da contagem com número: "${titulo}"`).toBeTruthy();
  return Number(m![1]);
}

/** No fim da página (rodapé à vista), a pílula não tapa nenhum texto nem link: o rodapé ganha a folga dela. */
async function fimDaPaginaLivre(page: Page, largura: number) {
  // Pista 3 (mordida de 0c233a960): com base de dados a página ainda cresce depois do 1.º salto (no laboratório, a
  // 768 px, parava ~275 px acima do fim e a pílula ficava sobre cartões a meio da página). Rola até o fim ficar estável.
  await expect
    .poll(async () => page.evaluate(() => { window.scrollTo(0, document.documentElement.scrollHeight); return Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight - 1; }), { timeout: 15_000 })
    .toBe(true);
  await expect(page.getByTestId("pilula-mapa-flutuante")).toBeVisible();
  const cobertos = await page.evaluate(() => {
    const pil = document.querySelector('[data-testid="pilula-mapa-flutuante"]')!.getBoundingClientRect();
    const folhas = [...document.querySelectorAll("footer *, main *")].filter(
      (e) => !e.closest('[data-testid="pilula-mapa-flutuante"]') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())
    );
    return folhas
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.left < pil.right && pil.left < r.right && r.top < pil.bottom && pil.top < r.bottom;
      })
      .map((e) => (e as HTMLElement).innerText.trim().slice(0, 50));
  });
  expect(cobertos, `${largura}: a pílula não tapa o fim da página`).toEqual([]);
}

async function conferirPilula(page: Page, largura: number) {
  const pilula = page.getByTestId("pilula-mapa-flutuante");
  await expect(pilula).toBeVisible();
  // Gerente (09/12): abaixo do lg só a pílula leva ao mapa; o botão Mapa da fila de filtros fica no computador.
  await expect(page.getByTestId("pilula-mapa"), `${largura}: sem o botão Mapa da fila`).toBeHidden();
  // Branca com contorno (mockup busca-card).
  const [fundo, borda] = await pilula.evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).borderTopWidth]);
  expect(fundo, `${largura}: pílula branca`).toBe("rgb(255, 255, 255)");
  expect(borda, `${largura}: com contorno`).toBe("1px");
  const n = await numeroDaContagem(page);
  await expect(pilula).toHaveText(new RegExp(`^\\s*Mapa\\s*${n} ${n === 1 ? "imóvel" : "imóveis"}\\s*$`));
  await expect(pilula).toHaveAccessibleName(n === 1 ? "Ver o imóvel no mapa" : `Ver os ${n} imóveis no mapa`);
  const { width: w, height: h } = page.viewportSize()!;
  const p = (await pilula.boundingBox())!;
  expect(p.height, `${largura}: toque ≥ 44 px`).toBeGreaterThanOrEqual(44);
  expect(p.x, `${largura}: inteira à esquerda`).toBeGreaterThanOrEqual(0);
  expect(p.x + p.width, `${largura}: inteira à direita`).toBeLessThanOrEqual(w);
  expect(p.y + p.height, `${largura}: dentro da janela`).toBeLessThanOrEqual(h);
  expect(Math.abs(p.x + p.width / 2 - w / 2), `${largura}: no centro`).toBeLessThanOrEqual(1);
  // Texto numa linha só (sem quebrar "N imóveis").
  expect(p.height, `${largura}: uma linha`).toBeLessThanOrEqual(52);
  const pr = { left: p.x, right: p.x + p.width, top: p.y, bottom: p.y + p.height } as DOMRect;
  const abas = await caixa(page, 'nav[aria-label="Navegação principal"]');
  if (abas && abas.height > 0 && abas.top < h) expect(cruzam(pr, abas), `${largura}: não cruza a barra de abas`).toBe(false);
  const viva = await caixa(page, '[data-testid="fale-com-a-viva"]');
  if (viva && viva.width > 0) expect(cruzam(pr, viva), `${largura}: não cruza o "Fale com a Viva"`).toBe(false);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    `${largura}: sem rolagem lateral`
  ).toBeLessThanOrEqual(1);
  return { n, caixa: p };
}

test.describe("T2359 — E1373: pílula flutuante Mapa | N imóveis", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const largura of [390, 360] as const) {
    test(`${largura} px (toque): a pílula mostra a contagem e abre o mapa; Lista volta`, async ({ browser }) => {
      test.setTimeout(90_000);
      const ctx = await browser.newContext({ viewport: { width: largura, height: 800 }, hasTouch: true, isMobile: true });
      const page = await ctx.newPage();
      await page.goto("/buscar", { waitUntil: "networkidle" });
      await expect(page.getByTestId("busca-lista")).toBeVisible();
      // Asserção alterada (E1461, Daniel 12/12, com o E1405): o topo público voltou ao celular, o primeiro cartão desce
      // 72 px e, num ecrã de 800 px, a pílula taparia-o na carga — o E1405 esconde-a até o cartão passar. A pílula
      // confere-se depois de o primeiro cartão subir acima dela (como na t2393); antes, logo na carga.
      const mostrarPilula = async () => {
        const c = (await page.getByTestId("card-resultado").first().boundingBox())!;
        await page.evaluate((fim) => window.scrollBy(0, Math.ceil(fim)), c.y + c.height);
        await expect(page.getByTestId("pilula-mapa-flutuante")).toHaveAttribute("data-escondida", "0");
      };
      await mostrarPilula();
      const { caixa: antes } = await conferirPilula(page, largura);
      await page.screenshot({ path: `${SAIDA}/t2359-pilula-${largura}.png` });

      // Flutua: continua no mesmo lugar depois de rolar a lista.
      await page.mouse.wheel(0, 900);
      await page.evaluate(() => window.scrollBy(0, 900));
      await expect(page.getByTestId("pilula-mapa-flutuante")).toBeVisible();
      const rolada = (await page.getByTestId("pilula-mapa-flutuante").boundingBox())!;
      expect(Math.round(rolada.y), `${largura}: fixa ao rolar`).toBe(Math.round(antes.y));

      await fimDaPaginaLivre(page, largura);
      await page.evaluate(() => window.scrollTo(0, 0));
      await mostrarPilula();
      await page.getByTestId("pilula-mapa-flutuante").tap();
      await expect(page.getByTestId("folha-mapa")).toBeVisible();
      await expect(page.getByTestId("busca-lista")).toBeHidden();
      await expect(page.getByTestId("pilula-mapa-flutuante")).toHaveCount(0);
      const lista = page.getByTestId("botao-lista-mapa");
      await expect(lista).toBeVisible();
      const l = (await lista.boundingBox())!;
      expect(Math.round(l.y + l.height), `${largura}: o "Lista" no mesmo lugar (fundo)`).toBe(Math.round(antes.y + antes.height));
      await page.screenshot({ path: `${SAIDA}/t2359-mapa-aberto-${largura}.png` });

      await lista.tap();
      await expect(page.getByTestId("busca-lista")).toBeVisible();
      await expect(page.getByTestId("folha-mapa")).toHaveCount(0);
      await conferirPilula(page, largura);
      await ctx.close();
    });
  }

  test("768 px: a mesma pílula, inteira e com a contagem", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/buscar", { waitUntil: "networkidle" });
    await conferirPilula(page, 768);
    await fimDaPaginaLivre(page, 768);
    await page.screenshot({ path: `${SAIDA}/t2359-pilula-768.png` });
  });

  test("1280 px: sem a pílula (o mapa já está ao lado da lista)", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/buscar", { waitUntil: "networkidle" });
    await expect(page.getByTestId("busca-lista")).toBeVisible();
    await expect(page.getByTestId("pilula-mapa-flutuante")).toBeHidden();
    await expect(page.getByTestId("pilula-mapa"), "no computador fica o botão Mapa da fila").toBeVisible();
  });

  test("390 px, busca vazia: sem a pílula", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/buscar?preco=300", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("busca-vazia")).toBeVisible({ timeout: 25_000 });
    await expect(page.getByTestId("pilula-mapa-flutuante")).toHaveCount(0);
  });
});
