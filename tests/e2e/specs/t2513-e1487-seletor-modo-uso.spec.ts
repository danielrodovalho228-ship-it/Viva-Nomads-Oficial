import { test, expect, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { abrirMenu, barraDoPapel, faixa, painelDoMenu, reporModoProprietario, seletorDeModo, trocarPapelPeloMenu } from "../fixtures/menu-unico";

/*
  t2513 — E1487, emenda variante A (decisão do Daniel de 15/12; ordem do Gerente, Pista 4) @E1487: o seletor de modo na
  casca REAL, com sessão.
  1. Trocar muda as abas de baixo, a faixa do computador, os grupos do menu e o Início, SEM recarregar a página.
  2. Um link direto para uma tela do dono, com o morador guardado, abre no modo proprietário, com a barra certa.
  3. A conta só de morador vê "Anunciar meu imóvel", que leva ao cadastro; o modo guardado não muda.
  4. Nenhum grupo de outro papel aparece em modo nenhum.
  5. O interruptor antigo não aparece em lado nenhum; o endereço antigo (?modo=) leva ao modo pedido.
  6. Uma conversa de outro papel abre no modo desse papel.
  (§44 regra 2: o ponto 2 passa pela tela de confirmação da ligação; ver t9623.)
  7. SM-4 (coordenador 15/12): a conta sem imóvel tem UMA entrada de anunciar no painel (o convite do seletor); a conta
     com imóvel não vê convite nenhum no seletor.
  (A fidelidade do seletor e da transição contra o mockup A: t2512.)
*/

const GRUPOS_DO_PAPEL: Record<string, string[]> = { morador: ["moradia"], proprietario: ["imoveis", "dinheiro"], parceiro: ["avaliador"] };
const TODOS = ["moradia", "imoveis", "dinheiro", "avaliador"];

async function gruposVisiveis(p: Page): Promise<string[]> {
  const painel = await abrirMenu(p);
  return painel.locator('[data-testid^="mu-grupo-"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")!.slice("mu-grupo-".length)));
}

/** Uma marca na janela: some se a página recarregar. */
const marcar = (p: Page) => p.evaluate(() => ((window as unknown as { __semRecarregar?: number }).__semRecarregar = 1));
const marcada = (p: Page) => p.evaluate(() => (window as unknown as { __semRecarregar?: number }).__semRecarregar === 1);

test.describe("t2513 — o seletor de modo na casca real (proprietário) @E1487", () => {
  test.use({ storageState: authFile("proprietario") });
  // Cura do LC-3 (Pista 4, 15/12): a conta `proprietario` é partilhada com o resto da prévia (t40, t8). Cada teste daqui
  // troca o modo dela; no fim, mesmo que o teste falhe a meio, ela volta ao modo proprietário — e a volta é provada.
  test.afterEach(async ({ page }) => {
    await reporModoProprietario(page);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — a troca muda abas, faixa, grupos e Início sem recarregar; nenhum grupo de outro papel`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
      await trocarPapelPeloMenu(page, "morador");
      await marcar(page);
      for (const [de, para] of [["morador", "proprietario"], ["proprietario", "morador"]] as const) {
        const abasAntes = (await barraDoPapel(page).locator("[data-rotulo]").allTextContents()).map((t) => t.trim());
        const painel = await abrirMenu(page);
        await expect(seletorDeModo(page).getByTestId(`mu-seletor-${de}`)).toHaveAttribute("aria-checked", "true");
        await seletorDeModo(page).getByTestId(`mu-seletor-${para}`).click();
        // A lista do menu muda na hora (antes de o painel fechar).
        await expect(painel.getByTestId("mu-rolagem")).toHaveAttribute("data-modo", para);
        await expect(painel).toBeHidden({ timeout: 10_000 });
        await expect(page).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
        await expect(barraDoPapel(page)).toHaveAttribute("data-papel", para, { timeout: 30_000 });
        const abasDepois = (await barraDoPapel(page).locator("[data-rotulo]").allTextContents()).map((t) => t.trim());
        expect(abasDepois, "as abas trocaram").not.toEqual(abasAntes);
        if (largura === 1280) {
          const faixaAbas = (await faixa(page).getByTestId("mu-faixa-aba").allTextContents()).map((t) => t.replace(/\d+/g, "").trim());
          expect(faixaAbas, "a faixa do computador tem as abas do modo").toEqual(abasDepois);
        }
        await expect(page.getByTestId(para === "proprietario" ? "inicio-do-modo" : "inicio-so-morador")).toBeVisible({ timeout: 30_000 });
        const grupos = await gruposVisiveis(page);
        for (const g of GRUPOS_DO_PAPEL[para]) expect(grupos, `${para}: o grupo ${g}`).toContain(g);
        for (const g of TODOS.filter((x) => !GRUPOS_DO_PAPEL[para].includes(x))) expect(grupos, `${para}: nenhum grupo ${g}`).not.toContain(g);
        await painelDoMenu(page).getByTestId("mu-fechar").click();
        expect(await marcada(page), "sem recarregar a página").toBe(true);
      }
    });
  }

  test("SM-4: a conta com imóvel não vê convite de anunciar no seletor", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
    await abrirMenu(page);
    const sel = seletorDeModo(page);
    await expect(sel.getByTestId("mu-seletor-proprietario")).toHaveCount(1);
    await expect(sel.getByTestId("mu-seletor-anunciar")).toHaveCount(0);
    await expect(sel.locator('a[href="/dashboard/anunciar"], a[href^="/dashboard/imoveis/novo"]')).toHaveCount(0);
  });

  // §44 regra 2 (asserção alterada): a ligação direta para a tela do dono, com o morador guardado, pergunta primeiro; só
  // depois do "Mudar para Proprietário" abre no modo proprietário. A tela da confirmação: t9623.
  test("um link direto para a tela do dono, com o morador guardado, pergunta e depois abre no modo proprietário", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
    await trocarPapelPeloMenu(page, "morador");
    await page.goto("/dashboard/leads", { waitUntil: "domcontentloaded" });
    await expect(barraDoPapel(page)).toHaveAttribute("data-papel", "morador", { timeout: 30_000 });
    await page.getByTestId("confirmar-ligacao-mudar").click();
    await expect(barraDoPapel(page)).toHaveAttribute("data-papel", "proprietario", { timeout: 30_000 });
    await abrirMenu(page);
    await expect(seletorDeModo(page).getByTestId("mu-seletor-proprietario")).toHaveAttribute("aria-checked", "true");
    expect(await gruposVisiveis(page)).not.toContain("moradia");
  });

  test("o interruptor antigo não aparece; o endereço antigo leva ao modo pedido", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    for (const [modo, papel] of [["proprietario", "proprietario"], ["morador", "morador"]] as const) {
      await page.goto(`/dashboard?modo=${modo}`, { waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
      await expect(barraDoPapel(page)).toHaveAttribute("data-papel", papel, { timeout: 30_000 });
      await expect(page.locator('[data-testid^="inicio-modo"]')).toHaveCount(0);
    }
    for (const rota of ["/dashboard/conta", "/dashboard/mensagens", "/dashboard/imoveis"]) {
      await page.goto(rota, { waitUntil: "domcontentloaded" });
      await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
      await expect(page.locator('[data-testid^="inicio-modo"]'), rota).toHaveCount(0);
    }
  });

  test("uma conversa de outro papel abre no modo desse papel", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
    await trocarPapelPeloMenu(page, "morador");
    await page.goto("/dashboard/mensagens", { waitUntil: "domcontentloaded" });
    const doDono = page.locator('[data-testid="mensagens-conversa"]:has([data-testid="mensagens-papel-do-item"][data-papel="proprietario"])');
    await page.getByTestId("mensagens-conversa").first().waitFor({ timeout: 30_000 }).catch(() => {});
    test.skip(!(await doDono.count()), "A conta de teste não tem conversa como proprietária (a regra está na trava e1487-seletor-modo-a).");
    await expect(doDono.first().getByTestId("mensagens-papel-do-item")).toHaveText("Como proprietário");
    await doDono.first().click();
    await expect(barraDoPapel(page)).toHaveAttribute("data-papel", "proprietario", { timeout: 30_000 });
  });
});

test.describe("t2513 — a conta só de morador (inquilino) @E1487", () => {
  test.use({ storageState: authFile("inquilino") });

  test("§44 regra 4: sem pílula, vê só 'Anunciar meu imóvel', que leva ao cadastro; o modo guardado não muda", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
    await abrirMenu(page);
    const sel = seletorDeModo(page);
    // §44 regra 4: um papel só (morador) → sem pílula; fica só o convite do cadastro.
    await expect(sel).toHaveAttribute("data-pilula", "nao");
    await expect(sel.getByTestId("mu-seletor-morador")).toHaveCount(0);
    await expect(sel.getByTestId("mu-seletor-proprietario")).toHaveCount(0);
    const anunciar = sel.getByTestId("mu-seletor-anunciar");
    await expect(anunciar).toHaveText("Anunciar meu imóvel");
    await expect(anunciar).toHaveAttribute("href", "/dashboard/imoveis/novo");
    // SM-4 (coordenador 15/12): uma entrada só para anunciar em todo o painel do menu — o convite do seletor. Contadas as
    // ligações para as duas portas do anúncio (mesmo escondidas num grupo fechado) e as ligações visíveis com "anunci".
    const painel = painelDoMenu(page);
    await expect(painel.locator('a[href="/dashboard/anunciar"], a[href^="/dashboard/imoveis/novo"]'), "uma porta de anunciar no painel").toHaveCount(1);
    await expect(painel.getByRole("link", { name: /an[uú]nci/i }), "um link de anunciar no painel").toHaveCount(1);
    expect(await gruposVisiveis(page)).not.toEqual(expect.arrayContaining(["imoveis"]));
    await anunciar.click();
    await expect(page).toHaveURL(/\/dashboard\/imoveis\/novo/, { timeout: 30_000 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(barraDoPapel(page)).toHaveAttribute("data-papel", "morador", { timeout: 30_000 });
  });
});
