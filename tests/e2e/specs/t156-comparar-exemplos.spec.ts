import { test, expect, type Locator, type Page } from "@playwright/test";

/**
 * Ordem ebc51995 (P0) — Comparar com anúncios de exemplo (ube-001…): o /comparar descartava
 * ids que não eram UUID e mostrava só o estado vazio. Público, 390 e 1280 px.
 * Asserção alterada (E1358, 07/12): a caixa "Comparar" e a barra saíram da /buscar; a seleção se faz na página do
 * anúncio (CompararNoAnuncio, guardada no aparelho). Fluxo inteiro: /buscar → abrir 2 anúncios e marcar cada um →
 * entrada visível e descoberta (nada fixo por cima) → "Comparar (2)" → tabela com os 2 → recarregar → 3º e 4º: o 4º
 * dá aviso → desmarcar todos (o "Limpar" da barra saiu). Repetido com 2 imóveis reais (UUID) quando a busca tem.
 */
const UUID_HREF = /\/imoveis\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Links dos cartões da busca; `real` filtra por UUID, senão pega os de exemplo (ube-NNN). */
async function hrefsDaBusca(page: Page): Promise<string[]> {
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
  return page
    .getByTestId("card-resultado")
    .evaluateAll((cs) => cs.map((c) => c.querySelector('a[href^="/imoveis/"]')?.getAttribute("href") ?? "").filter(Boolean));
}
const doTipo = (hrefs: string[], real: boolean) => hrefs.filter((h) => (real ? UUID_HREF.test(h) : /\/imoveis\/ube-\d{3}$/.test(h)));

/**
 * Asserção alterada (E1358, 07/12): no lugar de "barra acima das abas", a entrada do comparativo, rolada ao meio da tela,
 * fica descoberta — o centro acerta o próprio controle (nem barra fixa, nem abas, nem o Fale com a Viva por cima).
 */
async function entradaDescoberta(alvo: Locator) {
  await alvo.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
  const livre = await alvo.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!e && (e === el || el.contains(e)) ? "" : `${el.getAttribute("data-testid")} coberto por ${e?.tagName}.${e?.getAttribute("data-testid") ?? e?.className}`;
  });
  expect(livre, "a entrada do comparativo fica descoberta").toBe("");
}

/** Abre o anúncio e alterna "Adicionar à comparação"; devolve o botão. */
async function alternarNoAnuncio(page: Page, href: string) {
  await page.goto(href, { waitUntil: "domcontentloaded" });
  const marcar = page.getByTestId("comparar-anuncio-marcar");
  await expect(marcar).toBeVisible();
  await entradaDescoberta(marcar);
  await marcar.click();
  return marcar;
}

for (const largura of [390, 1280]) {
  test.describe(`T156 — Comparar anúncios de exemplo (${largura} px)`, () => {
    test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: largura, height: 844 } });

    test("URL com ube-001,ube-002 mostra a tabela com os 2 e mantém ao recarregar", async ({ page }) => {
      await page.goto("/comparar?comparar=ube-001,ube-002", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("comparar-tabela")).toBeVisible();
      await expect(page.getByTestId("comparar-coluna")).toHaveCount(2);
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("comparar-coluna")).toHaveCount(2);
      await expect(page.getByTestId("comparar-vazio")).toHaveCount(0);
    });

    test("texto fora do padrão continua sendo descartado", async ({ page }) => {
      await page.goto("/comparar?comparar=ube-001,ube-1,<script>", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("comparar-vazio")).toBeVisible();
    });

    for (const [rotulo, real] of [["2 de exemplo", false], ["2 imóveis reais (UUID)", true]] as const) {
      test(`fluxo com ${rotulo}: anúncio → marcar → entrada descoberta → tabela → recarregar → 4º dá aviso → desmarcar`, async ({ page }) => {
        const todos = await hrefsDaBusca(page);
        const idx = doTipo(todos, real);
        test.skip(idx.length < 2, `menos de 2 imóveis ${real ? "reais" : "de exemplo"} na busca do ambiente`);

        const m1 = await alternarNoAnuncio(page, idx[0]);
        await expect(m1).toHaveAttribute("aria-pressed", "true");
        await alternarNoAnuncio(page, idx[1]);
        const abrir = page.getByTestId("comparar-anuncio-abrir");
        await expect(abrir).toContainText("Comparar (2)");
        await entradaDescoberta(abrir);
        await abrir.click();

        await expect(page).toHaveURL(/\/comparar\?comparar=[\w-]+,[\w-]+/);
        await expect(page.getByTestId("comparar-tabela")).toBeVisible();
        await expect(page.getByTestId("comparar-coluna")).toHaveCount(2);
        await page.reload({ waitUntil: "domcontentloaded" });
        await expect(page.getByTestId("comparar-coluna")).toHaveCount(2);
        await page.screenshot({ path: `tests/laboratorio/saida/t156-comparar-${real ? "real" : "exemplo"}-${largura}.png`, fullPage: true });

        // 3º: qualquer outro anúncio; 4º: mais um, que deve ser recusado com aviso.
        const outros = todos.filter((h) => !idx.slice(0, 2).includes(h));
        test.skip(outros.length < 2, "menos de 4 imóveis na busca para testar o limite");
        await alternarNoAnuncio(page, outros[0]);
        await expect(page.getByTestId("comparar-anuncio-abrir")).toContainText("Comparar (3)");
        const m4 = await alternarNoAnuncio(page, outros[1]);
        await expect(page.getByTestId("comparar-anuncio-aviso")).toContainText("até 3 imóveis");
        await expect(m4).toHaveAttribute("aria-pressed", "false");
        // Asserção alterada (E1358, 07/12): sem o "Limpar" da barra, desmarca-se em cada anúncio; com 1 só, sai o "Comparar".
        for (const h of [outros[0], idx[1]]) await expect(await alternarNoAnuncio(page, h)).toHaveAttribute("aria-pressed", "false");
        await expect(page.getByTestId("comparar-anuncio-abrir")).toHaveCount(0);
        const ultimo = await alternarNoAnuncio(page, idx[0]);
        await expect(ultimo).toHaveAttribute("aria-pressed", "false");
      });
    }
  });
}
