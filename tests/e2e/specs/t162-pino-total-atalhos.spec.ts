import { test, expect, type Page } from "@playwright/test";

/**
 * T162 — ordem 544b148a: pino do mapa = total do cartão (também com filtro), cada atalho de preço/categoria
 * da home leva a tantos resultados quanto anuncia, e nenhuma caixinha de comparar fica sob a barra fixa. Público, 390 e 1280 px.
 */
const brl = (t: string) => Number((t.match(/R\$\s*([\d.]+)/)?.[1] ?? "0").replace(/\./g, ""));

async function pinoIgualCartao(page: Page) {
  const pinos = page.getByTestId("pin-mapa");
  test.skip((await pinos.count()) === 0, "mapa não desenhou pinos neste ambiente");
  const ids = await pinos.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id ?? ""));
  let conferidos = 0;
  for (const id of ids) {
    const cartao = page.locator(`[data-testid="card-resultado"]:has(a[href="/imoveis/${id}"])`).first();
    if ((await cartao.count()) === 0) continue;
    // Asserção alterada (E1358, 07/12): o cartão mostra só o total da estadia ("R$ Y" + "por N meses"); o pino
    // mostra o total do MÊS. Mesma fonte: pino × N = Y (o cartão arredonda ao real).
    const total = brl(await cartao.getByTestId("cartao-preco-total").innerText());
    const meses = Number((await cartao.getByTestId("cartao-preco-rotulo").innerText()).match(/por (\d+) m[eê]s/)?.[1] ?? NaN);
    expect(meses, `meses do cartão ${id}`).toBeGreaterThan(0);
    const pino = brl(await page.locator(`[data-testid="pin-mapa"][data-id="${id}"]`).first().innerText());
    expect(Math.abs(pino * meses - total), `pino do imóvel ${id} × ${meses}`).toBeLessThanOrEqual(1);
    conferidos++;
  }
  expect(conferidos).toBeGreaterThan(0);
}

for (const largura of [390, 1280]) {
  test.describe(`T162 — pino × cartão e atalhos (${largura} px)`, () => {
    test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: largura, height: largura === 390 ? 844 : 900 } });

    test("pino mostra o mesmo total do cartão, sem e com filtro", async ({ page }) => {
      await page.goto("/buscar", { waitUntil: "networkidle" });
      await pinoIgualCartao(page);
      await page.goto("/buscar?preco=3500", { waitUntil: "networkidle" });
      await pinoIgualCartao(page);
    });

    test("cada atalho da home: contagem anunciada = resultados na /buscar", async ({ page }) => {
      test.setTimeout(180_000); // vários atalhos, um carregamento da /buscar cada (lab: 45 s estourava)
      await page.goto("/", { waitUntil: "networkidle" });
      const atalhos = page.locator('a[href^="/buscar?"]').filter({ hasText: /\d+ imóve/ });
      const n = await atalhos.count();
      test.skip(n === 0, "home sem atalhos com contagem");
      const alvos: { href: string; qtd: number }[] = [];
      for (let i = 0; i < n; i++) {
        const a = atalhos.nth(i);
        const qtd = Number(((await a.innerText()).match(/(\d+) imóve/) ?? [])[1]);
        alvos.push({ href: (await a.getAttribute("href"))!, qtd });
      }
      for (const { href, qtd } of alvos) {
        expect(qtd, href).toBeGreaterThan(0);
        await page.goto(href, { waitUntil: "domcontentloaded" });
        await expect(page.getByTestId("card-resultado"), href).toHaveCount(qtd, { timeout: 20_000 });
      }
    });

    test("parâmetro desconhecido é ignorado, sem chip fantasma", async ({ page }) => {
      await page.goto("/buscar?parametro_que_nao_existe=1", { waitUntil: "networkidle" });
      // E82-A: sem chips de filtro ativo — nenhuma pílula com valor e "Mais filtros" sem "(N)".
      // Asserção alterada (E1390, 10/12): as pílulas Datas/Local/Tipo/Preço/Nível/Ordenar viraram a barra (local e linha
      // de resumo) e as seções da folha "Filtros". Sem chip fantasma = barra sem local, resumo "Adicionar datas •
      // Adicionar preço", Quartos e Pets desligados e o selo do botão Filtros com data-n "0".
      await expect(page.getByTestId("barra-local")).toHaveAttribute("data-valor", "");
      await expect(page.getByTestId("barra-resumo")).toHaveText("Adicionar datas • Adicionar preço");
      await expect(page.getByTestId("pilula-quartos")).toHaveAttribute("data-valor", "");
      await expect(page.getByTestId("pilula-pets")).toHaveAttribute("aria-checked", "false");
      await expect(page.getByTestId("pilula-mais")).toHaveAttribute("data-n", "0");
      await expect(page.getByTestId("card-resultado").first()).toBeVisible();
      // Asserção alterada (E1390, 10/12): na folha, nenhuma seção (Preço, Tipo, Só na Viva com o Nível, Ordenar…) com
      // "(N)" ligado no título.
      await page.getByTestId("pilula-mais").click();
      const secoes = page.getByTestId("painel-filtros").locator('[data-testid^="secao-"][data-testid$="-abrir"]');
      await expect(secoes.first()).toBeVisible();
      for (const t of await secoes.allInnerTexts()) expect(t, `seção "${t}" sem filtro ligado`).not.toMatch(/\(\d+\)/);
    });

    test("com itens marcados, nenhuma caixinha de comparar fica sob a barra fixa", async ({ page }) => {
      // Asserção alterada (E1358, 07/12): a caixinha e a barra "Comparar" saíram da /buscar (nada de comparar a cobrir ou
      // a ser coberto na lista). A entrada do comparativo mora na página do anúncio: com itens marcados, ela fica
      // descoberta — nem a barra fixa do celular, nem as abas, nem o Fale com a Viva por cima.
      await page.goto("/buscar", { waitUntil: "networkidle" });
      await expect(page.getByTestId("card-resultado").first()).toBeVisible();
      await expect(page.getByTestId("marcar-comparar")).toHaveCount(0);
      await expect(page.getByTestId("barra-comparar")).toHaveCount(0);
      const descoberto = (testid: string) =>
        page.getByTestId(testid).evaluate((el) => {
          el.scrollIntoView({ block: "center", behavior: "instant" });
          const r = el.getBoundingClientRect();
          const alvo = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return !!alvo && el.contains(alvo);
        });
      for (const id of ["ube-001", "ube-002"]) {
        await page.goto(`/imoveis/${id}`, { waitUntil: "domcontentloaded" });
        await page.getByTestId("comparar-anuncio-marcar").click();
        await expect(page.getByTestId("comparar-anuncio-marcar")).toHaveAttribute("aria-pressed", "true");
      }
      await expect(page.getByTestId("comparar-anuncio-abrir")).toBeVisible();
      expect(await descoberto("comparar-anuncio-marcar"), "marcar sob a barra fixa").toBe(true);
      expect(await descoberto("comparar-anuncio-abrir"), "Comparar (2) sob a barra fixa").toBe(true);
    });
  });
}
