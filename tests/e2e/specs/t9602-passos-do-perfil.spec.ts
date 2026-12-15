import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/**
 * T9602 — E1497, a peça dos passos do perfil, por papel (Meus dados). O morador vê "Seu perfil para morar: n de
 * total passos"; o proprietário vê também "Seu perfil de proprietário", com a chave Pix e os dados fiscais. O botão é a
 * ação do primeiro passo em falta. A chave Pix gravada na fonte da tela Pagamentos (recebimento_pix) vira "Feito" e
 * conta mais um passo — as portas e os passos leem a mesma fonte. Nunca percentagem. 390 e 1280.
 */
const SAIDA = "tests/laboratorio/saida";
const TITULO_MORAR = /^Seu perfil para morar: (\d+) de (\d+) passos$/;
const TITULO_DONO = /^Seu perfil de proprietário: (\d+) de (\d+) passos$/;

test.describe("T9602 — E1497: passos do perfil por papel", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });
  const senha = novaSenha();
  const sufixo = novoSufixo();
  const morador = { email: `inq.t9602.${sufixo}@lab.vivanomads.test`, nome: "Rita Moura", role: "tenant" as const };
  const dono = { email: `dono.t9602.${sufixo}@lab.vivanomads.test`, nome: "Paulo Teixeira", role: "owner" as const };
  const ids: string[] = [];
  test.beforeAll(async () => {
    ids.push(await criarConta(morador, senha));
    const donoId = await criarConta(dono, senha);
    ids.push(donoId);
    await criarImovelPronto(donoId, "Estúdio T9602", { ativo: true });
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  async function abrir(browser: Browser, email: string, w: number): Promise<Page> {
    const p = await entrar(browser, email, senha);
    await p.setViewportSize({ width: w, height: w === 1280 ? 900 : 844 });
    await p.goto("/dashboard/conta/dados", { waitUntil: "domcontentloaded" });
    await p.getByTestId("degraus-perfil").waitFor({ timeout: 20_000 });
    return p;
  }
  const titulo = async (p: Page, papel: string) => ((await p.locator(`#passos-${papel}-titulo`).textContent()) ?? "").trim();

  for (const w of [390, 1280]) {
    test(`morador a ${w} px: só a peça de morar, passos com estado e o botão do passo em falta`, async ({ browser }) => {
      const p = await abrir(browser, morador.email, w);
      const sec = p.getByTestId("passos-morador");
      await expect(sec).toBeVisible();
      await expect(p.getByTestId("passos-proprietario")).toHaveCount(0);
      const m = (await titulo(p, "morador")).match(TITULO_MORAR);
      expect(m, "título conta passos").not.toBeNull();
      expect(Number(m![2])).toBe(await sec.locator("[data-degrau]").count());
      expect(Number(m![1])).toBe(await sec.locator('[data-degrau][data-feito="1"]').count());
      // Conta do laboratório: e-mail confirmado e telefone informado; sem foto nem apresentação.
      await expect(sec.locator('[data-degrau="email_telefone"]')).toHaveAttribute("data-feito", "1");
      await expect(sec.locator('[data-degrau="foto_apresentacao"]')).toHaveAttribute("data-feito", "0");
      await expect(sec.locator('[data-degrau="foto_apresentacao"] [data-testid="degrau-estado"]')).toHaveText("Falta completar");
      await expect(sec.locator('[data-degrau="email_telefone"] [data-testid="degrau-estado"]')).toHaveText("Feito");
      const botao = p.getByTestId("passos-morador-proximo");
      await expect(botao).toHaveText("Completar foto e apresentação");
      await expect(botao).toHaveAttribute("href", "/dashboard/conta/perfil");
      await expect(p.getByTestId("degraus-perfil")).not.toContainText("%");
      await p.screenshot({ path: `${SAIDA}/t9602-morador-${w}.png`, fullPage: true });
      await p.context().close();
    });
  }

  test("proprietário: a peça de proprietário conta a chave Pix pela mesma fonte da tela Pagamentos", async ({ browser }) => {
    let p = await abrir(browser, dono.email, 1280);
    await expect(p.getByTestId("passos-morador")).toBeVisible();
    const sec = p.getByTestId("passos-proprietario");
    await expect(sec).toBeVisible();
    await expect(sec.locator('[data-degrau="chave_pix"]')).toHaveAttribute("data-feito", "0");
    await expect(sec.locator('[data-degrau="dados_fiscais"]')).toBeVisible();
    const antes = (await titulo(p, "proprietario")).match(TITULO_DONO);
    expect(antes, "título do proprietário conta passos").not.toBeNull();
    await p.screenshot({ path: `${SAIDA}/t9602-proprietario-antes-1280.png`, fullPage: true });
    await p.context().close();

    const { error } = await adm().from("recebimento_pix").upsert({ user_id: ids[1], tipo: "email", chave: dono.email }, { onConflict: "user_id" });
    if (error) throw error;
    p = await abrir(browser, dono.email, 390);
    const sec2 = p.getByTestId("passos-proprietario");
    await expect(sec2.locator('[data-degrau="chave_pix"]')).toHaveAttribute("data-feito", "1");
    const depois = (await titulo(p, "proprietario")).match(TITULO_DONO);
    expect(Number(depois![1])).toBe(Number(antes![1]) + 1);
    expect(Number(depois![2])).toBe(Number(antes![2]));
    await p.screenshot({ path: `${SAIDA}/t9602-proprietario-depois-390.png`, fullPage: true });
    await p.context().close();
  });
});
