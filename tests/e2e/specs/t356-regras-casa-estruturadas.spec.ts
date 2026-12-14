import { test, expect, type Locator, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/**
 * T356 — CAMPOS-1: regras da casa ESTRUTURADAS.
 *   1. o dono define no editor (grupo "Regras da casa" → Convivência): silêncio 22h–8h, fumar só na área externa, festas
 *      proibidas, visitas até 22h sem pernoite → o servidor grava regras_casa validado e o smoking_allowed antigo acompanha;
 *   2. a folha pública "Regras da casa" (Bom saber) mostra os fatos de sempre e uma linha com ícone por regra definida,
 *      sem "não informado"; a linha-resumo continua com os 2 primeiros fatos (390 e 1280);
 *   3. o dono desliga "Festas e eventos" (com confirmação) → a linha some da folha.
 */
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t356.${sufixo}@lab.vivanomads.test`, nome: "Rita Regras", role: "owner" as const };
const ids: { dono?: string; imovel?: string } = {};

async function semRolagemLateral(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
}
async function abrirSecaoRegras(d: Page) {
  await d.goto(`/dashboard/imoveis/${ids.imovel}/editar`, { waitUntil: "domcontentloaded" });
  const secao = d.getByTestId("secao-regras");
  await expect(async () => {
    if ((await secao.getAttribute("data-aberta")) !== "true") await secao.getByRole("button").first().click({ timeout: 3_000 });
    await expect(secao.getByTestId("regras-casa")).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
  return secao;
}
/** E56 + tela 06: cada regra tem o seu toggle; liga a regra se ela estiver desligada. */
async function ligarRegra(d: Page, id: string) {
  if ((await d.getByTestId(`bloco-${id}`).getAttribute("data-ligado")) !== "sim") await d.getByTestId(`bloco-${id}-toggle`).click();
  await expect(d.getByTestId(`bloco-${id}-conteudo`)).toBeVisible();
}
/**
 * Asserções alteradas (E1454 fatia 1, 12/12): as regras da casa saíram do Bom saber e vivem só no bloco único "Regras da
 * estadia" (mockup aprovado), cada uma com rótulo curto e valor ("Silêncio" · "Das 22h às 8h"). Antes (E1351): a linha
 * "Regras da casa" do Bom saber.
 */
async function abrirFolhaRegras(page: Page) {
  const bloco = page.getByTestId("regras-da-estadia");
  await expect(bloco).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("bom-saber-regras")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  return bloco;
}
/** O valor de uma regra do bloco único (sem o rótulo). */
const valor = (bloco: Locator, chave: string) => bloco.getByTestId(`regra-casa-${chave}`).getByTestId("regra-valor");
const regrasNoBanco = async () => (await adm().from("properties").select("regras_casa, smoking_allowed").eq("id", ids.imovel!).single()).data;

test.describe("T356 — CAMPOS-1: regras da casa estruturadas", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Studio das regras ${sufixo}`, { ativo: true, preco: 2800 });
    await adm().from("properties").update({ max_guests: 3, pets_allowed: false, smoking_allowed: true, regras_casa: null }).eq("id", ids.imovel);
  });
  test.afterAll(async () => {
    if (!NO_LABORATORIO) return;
    await apagarContas([ids.dono]);
  });

  test("1. o dono define as regras no editor → o servidor grava validado", async ({ browser }) => {
    test.setTimeout(150_000);
    const d = await entrar(browser, dono.email, senha);
    await d.setViewportSize({ width: 1280, height: 900 });
    const secao = await abrirSecaoRegras(d);
    for (const id of ["silencio", "fumo", "festas", "visitas"]) await ligarRegra(d, id);
    await secao.getByTestId("regras-casa-silencio-inicio").fill("22:00");
    await secao.getByTestId("regras-casa-silencio-fim").fill("08:00");
    await secao.getByTestId("regras-casa-fumo").getByRole("radio", { name: "Só na área externa", exact: true }).click();
    await secao.getByTestId("regras-casa-festas").getByRole("radio", { name: "Proibidas", exact: true }).click();
    await secao.getByTestId("regras-casa-visitas").getByRole("radio", { name: "Sim", exact: true }).click();
    await secao.getByTestId("regras-casa-visitas-ate").fill("22:00");
    await secao.getByTestId("regras-casa-pernoite").getByRole("radio", { name: "Não", exact: true }).click();
    await semRolagemLateral(d);
    await secao.getByTestId("regras-casa").screenshot({ path: `${SAIDA}/t356-editor-regras-1280.png` });
    await secao.getByRole("button", { name: "Salvar seção" }).click();
    await expect.poll(async () => (await regrasNoBanco())?.regras_casa, { timeout: 20_000 }).toEqual({
      silencio: { inicio: "22:00", fim: "08:00" },
      fumo: "area_externa",
      festas: "proibido",
      visitas: { permitidas: true, ate: "22:00", pernoite: false },
    });
    // Fumar só na área externa não é fumar no imóvel: o fato antigo acompanha.
    expect((await regrasNoBanco())?.smoking_allowed).toBe(false);
    await d.context().close();
  });

  for (const largura of [390, 1280]) {
    test(`2. a folha pública mostra cada regra definida com ícone, resumo curto — ${largura} px`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await page.goto(`/imoveis/${ids.imovel}`, { waitUntil: "domcontentloaded" });
      // Asserção alterada (E1454 fatia 1, 12/12): o bloco único traz a duração, as regras da casa e os horários; cada regra
      // definida aparece com rótulo e valor. A capacidade segue só no topo (H16).
      const janela = await abrirFolhaRegras(page);
      const lista = janela.getByTestId("regras-casa-lista");
      for (const c of ["duracao", "pets", "silencio", "fumo", "festas", "visitas"]) await expect(janela.getByTestId(`regra-casa-${c}`)).toHaveCount(1);
      await expect(janela.getByTestId("regra-casa-pessoas")).toHaveCount(0);
      await expect(page.getByText("Até 3 pessoas", { exact: false })).toHaveCount(1); // H16: uma só, no topo
      await expect(valor(janela, "pets")).toHaveText("Não aceita");
      await expect(valor(janela, "silencio")).toHaveText("Das 22h às 8h");
      await expect(valor(janela, "fumo")).toHaveText("Não fuma dentro de casa · só na área externa");
      await expect(valor(janela, "festas")).toHaveText("Festas não são permitidas");
      await expect(valor(janela, "visitas")).toHaveText("Visitas até às 22h · não podem pernoitar");
      for (const li of await lista.locator("li").all()) await expect(li.locator("svg")).toHaveCount(1);
      await expect(janela).not.toContainText(/não informad|não definid/i);
      await semRolagemLateral(page);
      await page.screenshot({ path: `${SAIDA}/t356-folha-regras-${largura}.png` });
    });
  }

  test("3. regra desligada (com confirmação) some da folha", async ({ browser }) => {
    test.setTimeout(150_000);
    const d = await entrar(browser, dono.email, senha);
    await d.setViewportSize({ width: 390, height: 844 });
    const secao = await abrirSecaoRegras(d);
    // Desligar a regra com escolha pede confirmação; "Desligar e apagar" a tira do anúncio ao salvar.
    await d.getByTestId("bloco-festas-toggle").click();
    await d.getByTestId("bloco-festas-confirmar-desligar").click();
    await secao.getByRole("button", { name: "Salvar seção" }).click();
    await expect.poll(async () => ((await regrasNoBanco())?.regras_casa as { festas?: string } | null)?.festas ?? null, { timeout: 20_000 }).toBeNull();
    await d.context().close();

    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await expect(async () => {
      await p.goto(`/imoveis/${ids.imovel}`, { waitUntil: "domcontentloaded" });
      const janela = await abrirFolhaRegras(p);
      await expect(janela.getByTestId("regra-casa-festas")).toHaveCount(0, { timeout: 3_000 });
      await expect(janela.getByTestId("regra-casa-silencio")).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 60_000 });
    await p.close();
  });
  test("4. CAMPOS-3: 'Outras regras' em texto livre vai ao banco e aparece por último na folha", async ({ browser }) => {
    test.setTimeout(150_000);
    const d = await entrar(browser, dono.email, senha);
    await d.setViewportSize({ width: 390, height: 844 });
    const secao = await abrirSecaoRegras(d);
    const outras = secao.getByTestId("regras-casa-outras");
    await outras.fill("  Tirar os sapatos   na sala ");
    await expect(secao.getByTestId("regras-casa-outras-contador")).toHaveText(/^\d+\/280$/); // conformidade 01/11: "N/MÁX", como os outros contadores do Passo 6
    await secao.getByTestId("regras-casa").screenshot({ path: `${SAIDA}/t356-outras-regras-editor-390.png` });
    await secao.getByRole("button", { name: "Salvar seção" }).click();
    await expect.poll(async () => ((await regrasNoBanco())?.regras_casa as { outras?: string } | null)?.outras ?? null, { timeout: 20_000 }).toBe("Tirar os sapatos na sala");
    await d.context().close();

    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await expect(async () => {
      await p.goto(`/imoveis/${ids.imovel}`, { waitUntil: "domcontentloaded" });
      const janela = await abrirFolhaRegras(p);
      // Asserção alterada (E1454 fatia 1, 12/12): no bloco único, "Outras regras" fecha as regras da casa (logo depois das
      // visitas); entrada, saída e os detalhes vêm a seguir, como antes nas Regras da estadia.
      const chaves = await janela.locator('[data-testid^="regra-casa-"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")));
      expect(chaves.indexOf("regra-casa-outras")).toBe(chaves.indexOf("regra-casa-visitas") + 1);
      await expect(valor(janela, "outras")).toHaveText("Tirar os sapatos na sala", { timeout: 3_000 });
      await expect(janela.getByTestId("regra-casa-outras").locator("svg")).toHaveCount(1);
    }).toPass({ timeout: 60_000 });
    await semRolagemLateral(p);
    await p.screenshot({ path: `${SAIDA}/t356-outras-regras-folha-390.png` });
    await p.close();
  });
});
