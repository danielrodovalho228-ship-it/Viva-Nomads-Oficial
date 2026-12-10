import { test, expect, type Page } from "@playwright/test";
import { areaDeToque } from "../fixtures/area-toque";
import { CLASSES, escutarImagens, varrerPagina, type Classe } from "../fixtures/varredura-pagina";

/*
  T2350 — E1358 (decisão do Daniel, 07/12): o cartão da /buscar no padrão Furnished Finder, nas cores da Viva.
  Fecho visual a 390, 768 e 1280 px na /buscar: sem estouro lateral, sem texto cortado, sem sobreposição no cartão, e
  área de toque ≥ 44 px no coração e na pílula de Pets. Também confere, no navegador:
   • a ordem: foto → (marca de exemplo) → tipo · local → título → livre → total → chips;
   • no máximo 4 chips, todos com texto; com ?pet=1, o chip "Aceita pets" acende em todos os cartões;
   • os cartões da mesma linha não esticam à altura do mais alto (cada um com a sua);
   • sem a caixa "Comparar" na busca; o /comparar abre a partir da página do anúncio (2 anúncios marcados).
  Público (dados de exemplo): roda local e no laboratório.
*/

const LARGURAS = [390, 768, 1280] as const;
const ORDEM = ["cartao-foto", "cartao-selo-exemplo", "cartao-tipo-local", "cartao-titulo", "cartao-disponivel", "cartao-preco", "cartao-chips"];

async function abrirBusca(page: Page, consulta = "") {
  await page.goto(`/buscar${consulta}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("card-resultado").first()).toBeVisible({ timeout: 20_000 });
}

/** Mede, em cada cartão da grade, a ordem, o corte e a sobreposição. Devolve a lista de achados (vazia = passou). */
async function medirCartoes(page: Page, ordem: string[]) {
  return page.getByTestId("grade-resultados").evaluate((grade, ordemIds) => {
    const achados: string[] = [];
    const larg = document.documentElement.clientWidth;
    const cruza = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    grade.querySelectorAll<HTMLElement>('[data-testid="cartao-imovel"]').forEach((c, n) => {
      const id = `cartão ${n + 1}`;
      const r = c.getBoundingClientRect();
      if (r.left < -1 || r.right > larg + 1) achados.push(`${id}: fora da tela (${Math.round(r.left)}–${Math.round(r.right)} de ${larg})`);
      // Ordem vertical dos blocos (os que existem neste cartão).
      const topos = ordemIds
        .map((t) => [t, c.querySelector(`[data-testid="${t}"]`)] as const)
        .filter(([, el]) => el)
        .map(([t, el]) => [t, (el as Element).getBoundingClientRect().top] as const);
      for (let i = 1; i < topos.length; i++) if (topos[i][1] < topos[i - 1][1] - 1) achados.push(`${id}: ${topos[i][0]} acima de ${topos[i - 1][0]}`);
      // Blocos de texto empilhados, sem se cruzar.
      const blocos = [...c.querySelectorAll<HTMLElement>('[data-testid="cartao-texto"] > *')].filter((e) => e.getBoundingClientRect().height > 0);
      for (let i = 1; i < blocos.length; i++) if (cruza(blocos[i - 1].getBoundingClientRect(), blocos[i].getBoundingClientRect())) achados.push(`${id}: ${blocos[i - 1].dataset.testid} cruza ${blocos[i].dataset.testid}`);
      // Total e quartos/banheiros lado a lado, sem se cruzar e dentro do cartão.
      const total = c.querySelector('[data-testid="cartao-preco-total"]')?.getBoundingClientRect();
      const qb = c.querySelector('[data-testid="cartao-quartos-banheiros"]')?.getBoundingClientRect();
      if (!total) achados.push(`${id}: sem total`);
      if (total && qb && cruza(total, qb)) achados.push(`${id}: total cruza quartos/banheiros`);
      if (qb && qb.right > r.right + 1) achados.push(`${id}: quartos/banheiros saem do cartão`);
      // Chips: no máximo 4, todos com texto, nenhum cortado nem fora do cartão.
      const chips = [...c.querySelectorAll<HTMLElement>("[data-chip]")];
      if (chips.length > 4) achados.push(`${id}: ${chips.length} chips`);
      for (const ch of chips) {
        if ((ch.textContent ?? "").trim().length < 3) achados.push(`${id}: chip ${ch.dataset.chip} sem texto`);
        if (ch.scrollWidth > ch.clientWidth + 1) achados.push(`${id}: chip ${ch.dataset.chip} cortado`);
        if (ch.getBoundingClientRect().right > r.right + 1) achados.push(`${id}: chip ${ch.dataset.chip} fora do cartão`);
      }
      // Sobre a foto: só o nível e o coração — e sem se cruzarem.
      const foto = c.querySelector('[data-testid="cartao-foto"]');
      if (foto?.querySelector('[data-testid="selos-simbolos"]')) achados.push(`${id}: símbolos sobre a foto`);
      const nivel = c.querySelector('[data-testid="card-nivel"]')?.getBoundingClientRect();
      const coracao = c.querySelector('[data-testid="coracao"]')?.getBoundingClientRect();
      if (nivel && coracao && cruza(nivel, coracao)) achados.push(`${id}: nível cruza o coração`);
      // Asserção alterada (E1389, 10/12 — decisão do Gerente): a pílula Comparar vive SOBRE a foto (excepção nomeada à regra
      // "só o nível e o coração"), sem cruzar o nível nem o coração, e nunca no corpo de texto do cartão.
      const pilula = c.querySelector('[data-testid="pilula-comparar"]')?.getBoundingClientRect();
      const areaFoto = foto?.getBoundingClientRect();
      if (!pilula || !areaFoto) achados.push(`${id}: sem a pílula Comparar`);
      else {
        if (pilula.left < areaFoto.left || pilula.right > areaFoto.right || pilula.top < areaFoto.top || pilula.bottom > areaFoto.bottom) achados.push(`${id}: pílula Comparar fora da foto`);
        if (nivel && cruza(pilula, nivel)) achados.push(`${id}: pílula Comparar cruza o nível`);
        if (coracao && cruza(pilula, coracao)) achados.push(`${id}: pílula Comparar cruza o coração`);
        // Decisão do Gerente (10/12, veredito da Pista 3): canto inferior esquerdo, e nem o alvo de toque chega ao centro.
        const alvo = c.querySelector('[data-testid="marcar-comparar"]')!.getBoundingClientRect();
        const link = c.querySelector(":scope > a")!.getBoundingClientRect();
        if (alvo.right >= link.left + link.width / 2 - 4) achados.push(`${id}: pílula Comparar chega ao centro do cartão`);
        if (pilula.left - areaFoto.left > areaFoto.width / 3 || areaFoto.bottom - pilula.bottom > areaFoto.height / 4) achados.push(`${id}: pílula Comparar fora do canto inferior esquerdo`);
      }
      if (c.querySelector('[data-testid="cartao-texto"] [data-testid="marcar-comparar"]')) achados.push(`${id}: Comparar no corpo do cartão`);
    });
    return achados;
  }, ordem);
}

test.describe("T2350 — E1358: cartão da /buscar (padrão Furnished Finder)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const largura of LARGURAS) {
    test(`${largura} px: ordem, sem corte, sem sobreposição, toque ≥ 44, sem esticar, varredura limpa`, async ({ browser }) => {
      test.setTimeout(150_000);
      const ctx = await browser.newContext({ viewport: { width: largura, height: largura === 390 ? 844 : 900 } });
      const page = await ctx.newPage();
      const respostas = escutarImagens(page);
      await abrirBusca(page);
      await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});

      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), "estouro lateral").toBeLessThanOrEqual(0);
      expect(await medirCartoes(page, ORDEM)).toEqual([]);
      // Asserção alterada (E1389, 10/12): a pílula "Comparar" volta, uma por cartão, sobre a foto (a varredura acima confere
      // o sítio); sem nada marcado, a faixa não aparece.
      await expect(page.getByTestId("marcar-comparar")).toHaveCount(await page.getByTestId("cartao-imovel").count());
      await expect(page.getByTestId("barra-comparar")).toHaveCount(0);

      // Toque ≥ 44: o coração do 1.º cartão e a pílula de Pets.
      expect((await areaDeToque(page.getByTestId("cartao-imovel").first().getByTestId("coracao"))).faltam, "coração").toEqual([]);
      expect((await areaDeToque(page.getByTestId("pilula-pets"))).faltam, "pílula Pets").toEqual([]);

      // Cada cartão com a própria altura: a grade não estica (align-items: start) e o cartão não enche o item.
      const alinhamento = await page.getByTestId("grade-resultados").evaluate((g) => getComputedStyle(g).alignItems);
      expect(alinhamento).toMatch(/^(start|flex-start|flow-start)$/); // Chromium 158: "flow-start"
      const folgas = await page.getByTestId("card-resultado").evaluateAll((itens) =>
        itens.map((it) => Math.round(it.getBoundingClientRect().height - (it.querySelector('[data-testid="cartao-imovel"]')?.getBoundingClientRect().height ?? 0))),
      );
      // O item só soma as linhas que vêm depois do cartão (tempo até o destino, rótulo "não medida"); nunca um vão de esticar.
      for (const f of folgas) expect(f).toBeLessThan(80);

      const achados = await varrerPagina(page, respostas);
      for (const k of Object.keys(CLASSES) as Classe[]) expect(achados[k], `${CLASSES[k]} (${largura} px)`).toEqual([]);
      await ctx.close();
    });
  }

  test("390 px: com ?pet=1 o chip 'Aceita pets' acende em todos os cartões; a pílula Pets fica ligada", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/buscar?pet=1", { waitUntil: "domcontentloaded" });
    // Asserção alterada (E1390, 10/12): a pílula Pets virou interruptor (role=switch): ligada = aria-checked, não aria-pressed.
    await expect(page.getByTestId("pilula-pets")).toHaveAttribute("aria-checked", "true");
    // A massa do laboratório pode não ter imóvel que aceite pets: aí a busca assenta vazia (e o chip aceso fica
    // provado no teste de renderização). Com cartões, todos levam o chip 'Aceita pets' aceso.
    const estadosDosCartoes = () =>
      page.getByTestId("cartao-imovel").evaluateAll((cs) => cs.map((c) => c.querySelector('[data-chip="pets"]')?.getAttribute("data-ativo") ?? "sem chip"));
    await expect(page.getByTestId("card-resultado").or(page.getByTestId("busca-vazia")).first()).toBeVisible({ timeout: 20_000 });
    await expect.poll(async () => { const e = await estadosDosCartoes(); return e.length > 0 && e.every((x) => x === "true") ? "acesos" : e.length === 0 ? "vazia" : e.join(","); }, { timeout: 20_000 }).toMatch(/^(acesos|vazia)$/);
    if ((await estadosDosCartoes()).length === 0) await expect(page.getByTestId("busca-vazia")).toBeVisible();
    // A pílula desliga e o parâmetro sai da URL (o mesmo ?pet= da folha).
    await page.getByTestId("pilula-pets").click();
    await expect(page).not.toHaveURL(/[?&]pet=1/);
  });

  test("390 px: o /comparar abre a partir da página do anúncio", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/imoveis/ube-001", { waitUntil: "domcontentloaded" });
    await page.evaluate(() => window.localStorage.removeItem("vivanomads-comparar"));
    await page.reload({ waitUntil: "domcontentloaded" });
    const marcar = page.getByTestId("comparar-anuncio-marcar");
    await expect(marcar).toBeVisible();
    await marcar.evaluate((e) => e.scrollIntoView({ block: "center" }));
    expect((await areaDeToque(marcar)).faltam, "toque").toEqual([]);
    await marcar.click();
    await expect(marcar).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("comparar-anuncio-abrir")).toHaveCount(0);

    await page.goto("/imoveis/ube-002", { waitUntil: "domcontentloaded" });
    await page.getByTestId("comparar-anuncio-marcar").click();
    const abrir = page.getByTestId("comparar-anuncio-abrir");
    await expect(abrir).toContainText("Comparar (2)");
    await abrir.click();
    await expect(page).toHaveURL(/\/comparar\?comparar=ube-001,ube-002/);
    await expect(page.getByTestId("comparar-coluna")).toHaveCount(2);
  });
});
