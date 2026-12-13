import { test, expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrarNaPagina, liberarLimiteLogin, liberarLimiteLoginIp, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2273 — E1321 (classe B, sessão; ORDEM-DUET-1857): o "Sair" à mão termina a sessão DE FACTO, mesmo sem rede para o
  Auth. Antes, o Sair chamava o signOut do Supabase e engolia o erro: com o logout a falhar ("Failed to fetch"), o
  auth-js não apagava a sessão — o cookie ficava e o painel voltava a abrir. Agora vai pela saída de facto do E1319.
  As duas portas do Sair: a casca do painel (barra lateral, computador) e o menu da Conta (celular).
  Prova: com o logout do Auth cortado, depois do Sair o cookie da sessão saiu e /dashboard manda para a entrada.
  Corre na main ANTES da correção, para provar que morde. Só no laboratório.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const conta = { email: `sair.t2273.${sufixo}@lab.vivanomads.test`, nome: "Rita Sair Sem Rede", role: "tenant" as const };
const ids: (string | undefined)[] = [];

async function cookiesDaSessao(ctx: BrowserContext) {
  return (await ctx.cookies()).filter((c) => /^sb-.+-auth-token/.test(c.name)).map((c) => c.name);
}

async function comSessao(browser: Browser, viewport: { width: number; height: number }) {
  await liberarLimiteLogin(conta.email);
  await liberarLimiteLoginIp();
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  await entrarNaPagina(page, conta.email, senha);
  expect(await cookiesDaSessao(ctx), "a sessão abriu (há cookie)").not.toEqual([]);
  return { ctx, page };
}

/** Corta o logout do Auth (Failed to fetch) e conta as tentativas. */
async function semRedeParaOAuth(ctx: BrowserContext) {
  const cortes = { n: 0 };
  await ctx.route("**/auth/v1/logout**", (r) => {
    cortes.n += 1;
    return r.abort("failed");
  });
  return cortes;
}

/** Fim de facto: o cookie saiu e o painel, pedido de novo, manda para a entrada. */
async function saiuDeFacto(ctx: BrowserContext, page: Page, onde: string) {
  await expect.poll(() => cookiesDaSessao(ctx), { message: `${onde}: o cookie da sessão saiu`, timeout: 15_000 }).toEqual([]);
  await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
  await expect.poll(() => new URL(page.url()).pathname, { message: `${onde}: o painel manda para a entrada`, timeout: 15_000 }).toBe("/auth");
  expect(await cookiesDaSessao(ctx), `${onde}: a volta ao painel não devolveu a sessão`).toEqual([]);
}

test.describe("T2273 — E1321: o Sair à mão termina a sessão de facto, mesmo sem rede para o Auth", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.push(await criarConta(conta, senha));
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  // Asserção alterada (E1427, menu único, Daniel 11/12): antes, o menu "Conta ▾" do topo do painel, item Sair. O topo de
  // abas saiu; o Sair da casca é o último item do ≡ da faixa (o mesmo handleSignOut da casca, sem rede para o Auth).
  // Asserção alterada (E1427 produção, Gerente 12/12, tela 18 do mapa): o Sair do ≡ abre a confirmação (/dashboard/sair);
  // o botão "Sair" dela chama o mesmo sairDaCasca, sem rede para o Auth — a mesma prova do cookie fora e da entrada.
  test("casca do painel (computador): ≡ → Sair, sem rede para o Auth → cookie fora, o painel pede a entrada", async ({ browser }) => {
    const { ctx, page } = await comSessao(browser, { width: 1280, height: 900 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    const abrir = page.getByTestId("mu-faixa").getByTestId("mu-abrir-menu");
    await expect(abrir).toBeVisible({ timeout: 20_000 });
    const cortes = await semRedeParaOAuth(ctx);
    await abrir.click();
    await page.getByTestId("mu-painel").getByTestId("mu-sair").click();
    await expect(page).toHaveURL(/\/dashboard\/sair/, { timeout: 20_000 });
    await page.getByTestId("sair-confirmar").click();
    await saiuDeFacto(ctx, page, "casca do painel");
    expect(cortes.n, "a revogação no servidor foi tentada (e cortada)").toBeGreaterThan(0);
    await ctx.close();
  });

  test("menu da Conta (celular): Sair, sem rede para o Auth → cookie fora, o painel pede a entrada", async ({ browser }) => {
    const { ctx, page } = await comSessao(browser, { width: 390, height: 844 });
    await page.goto("/dashboard/conta", { waitUntil: "domcontentloaded" });
    const sair = page.getByTestId("conta-menu").getByRole("button", { name: /^Sair\b/ });
    await expect(sair).toBeVisible({ timeout: 20_000 });
    const cortes = await semRedeParaOAuth(ctx);
    await sair.click();
    await saiuDeFacto(ctx, page, "menu da Conta");
    expect(cortes.n, "a revogação no servidor foi tentada (e cortada)").toBeGreaterThan(0);
    await ctx.close();
  });
});
