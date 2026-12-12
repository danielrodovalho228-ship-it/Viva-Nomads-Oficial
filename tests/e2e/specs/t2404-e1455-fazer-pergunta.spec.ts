import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/**
 * T2404 — E1455 (E1454 fatia 5, 12/12): "Fazer uma pergunta" (cartão "Sobre o proprietário" e quadro "Ao tocar em Fazer
 * uma pergunta" do mockup do celular). 390 e 1280.
 *   1. O botão só existe com a identidade do proprietário confirmada pela CAF; sem ela, nem botão nem nota. Sem
 *      sessão, o botão leva ao /auth com a volta interna ao anúncio.
 *   2. Com sessão: a tela abre com a frase, o imóvel, "A sua pergunta", o aviso de segurança e o selo de confiança só
 *      com o confirmado. Sem campo de WhatsApp nem de telefone. Enviar grava a pergunta na conversa, dentro da Viva.
 */
const SAIDA = "tests/laboratorio/saida";
const verificar = (id: string) =>
  adm()
    .from("tenant_verifications")
    .insert({ tenant_id: id, caf_result: { identity: true, document: true, liveness: true, light: "green", simulado: true }, traffic_light: "green", valid_until: new Date(Date.now() + 365 * 86_400_000).toISOString() });

test.describe("T2404 — E1455: Fazer uma pergunta", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 45_000 });
  const senha = novaSenha();
  const sufixo = novoSufixo();
  const donoCaf = { email: `dono.caf.t2404.${sufixo}@lab.vivanomads.test`, nome: "Lucia Pergunta", role: "owner" as const };
  const donoSem = { email: `dono.sem.t2404.${sufixo}@lab.vivanomads.test`, nome: "Rui Semcaf", role: "owner" as const };
  const inq = { email: `inq.t2404.${sufixo}@lab.vivanomads.test`, nome: "Ines Pergunta", role: "tenant" as const };
  const ids: { donoCaf?: string; donoSem?: string; inq?: string; comCaf?: string; semCaf?: string } = {};

  test.beforeAll(async () => {
    ids.donoCaf = await criarConta(donoCaf, senha);
    ids.donoSem = await criarConta(donoSem, senha);
    ids.inq = await criarConta(inq, senha);
    expect((await verificar(ids.donoCaf)).error).toBeNull();
    expect((await verificar(ids.inq)).error).toBeNull();
    ids.comCaf = await criarImovelPronto(ids.donoCaf, `Casa da pergunta ${sufixo}`, { ativo: true, preco: 4100 });
    ids.semCaf = await criarImovelPronto(ids.donoSem, `Casa sem CAF ${sufixo}`, { ativo: true, preco: 3900 });
  });
  test.afterAll(async () => {
    for (const id of [ids.comCaf, ids.semCaf]) if (id) await adm().from("messages").delete().eq("property_id", id);
    await apagarContas([ids.donoCaf, ids.donoSem, ids.inq]);
  });

  async function abrir(p: Page, id: string) {
    await p.goto(`/imoveis/${id}`, { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("sobre-proprietario")).toBeVisible({ timeout: 30_000 });
  }

  for (const w of [390, 1280]) {
    test(`1. a ${w} px: o botão só com a CAF do proprietário; sem sessão, leva a entrar e volta aqui`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: w === 1280 ? 900 : 844 });
      await abrir(page, ids.semCaf!);
      await expect(page.getByTestId("dono-fazer-pergunta")).toHaveCount(0);
      await expect(page.getByTestId("dono-pergunta-nota")).toHaveCount(0);

      await abrir(page, ids.comCaf!);
      const botao = page.getByTestId("dono-fazer-pergunta");
      await expect(botao).toHaveText("Fazer uma pergunta");
      await expect(botao).toHaveAttribute("data-cta", "");
      await expect(page.getByTestId("dono-pergunta-nota")).toHaveText("Só com sessão iniciada e identidade confirmada pela CAF, dos dois lados.");
      await page.getByTestId("sobre-proprietario").screenshot({ path: `${SAIDA}/t2404-cartao-dono-${w}.png` });
      await expect(async () => {
        await botao.click({ timeout: 3_000 });
        await page.waitForURL(/\/auth\?/, { timeout: 3_000 });
      }).toPass({ timeout: 30_000 });
      expect(new URL(page.url()).searchParams.get("redirect")).toBe(`/imoveis/${ids.comCaf}`);
    });
  }

  test("2. com sessão: a tela da pergunta, sem WhatsApp, e a pergunta fica na Viva", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await entrarNaPagina(page, inq.email, senha);
    await abrir(page, ids.comCaf!);
    const tela = page.getByTestId("pergunta-ao-dono");
    await expect(async () => {
      await page.getByTestId("dono-fazer-pergunta").click({ timeout: 3_000 });
      await expect(tela).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
    await expect(tela.getByRole("heading", { name: "Fazer uma pergunta" })).toBeVisible();
    await expect(tela).toContainText("sobre este imóvel. A pergunta só existe com sessão iniciada e identidade confirmada pela CAF");
    await expect(tela.getByTestId("pergunta-imovel")).toContainText(`Casa da pergunta ${sufixo}`);
    await expect(tela.getByTestId("pergunta-imovel")).toContainText("/mês");
    await expect(tela.getByLabel("A sua pergunta")).toBeVisible();
    await expect(tela.getByTestId("pergunta-aviso")).toContainText("Nunca passe o seu telefone nem o seu e-mail por fora da plataforma");
    const selo = tela.getByTestId("pergunta-selo");
    await expect(selo).toContainText("O seu selo de confiança vai junto com a pergunta.");
    await expect(selo).toContainText("Identidade confirmada pela CAF");
    await expect(selo).not.toContainText(/por confirmar/i);
    await expect(tela.locator('input[type="tel"], input[inputmode="tel"]')).toHaveCount(0);
    await expect(tela).not.toContainText(/whats/i);
    await expect(tela.getByTestId("pergunta-enviar")).toBeDisabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `${SAIDA}/t2404-tela-pergunta-390.png` });

    const pergunta = `A casa aceita um cachorro de porte médio? ${sufixo}`;
    await tela.getByLabel("A sua pergunta").fill(pergunta);
    await tela.getByTestId("pergunta-enviar").click();
    await expect(tela).toHaveCount(0, { timeout: 20_000 });
    await expect
      .poll(async () => ((await adm().from("messages").select("body").eq("property_id", ids.comCaf!)).data ?? []).some((m) => String(m.body).includes(pergunta)), { timeout: 20_000 })
      .toBe(true);
  });
});
