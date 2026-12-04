import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, liberarLimiteLogin, liberarLimiteLoginIp, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2266 — E1315 + E1319 (especificação do coordenador, ORDEM-DUET-1820; correção da ORDEM-DUET-1854), com relógio
  simulado. Às 24 horas a sessão termina DE FACTO em qualquer página: os cookies da sessão saem e, ao recarregar, a pessoa
  não volta ao estado guardado. O que muda é o destino:
   S2  em /, /buscar e num anúncio → sem navegação, já como visitante, cookie fora;
   S3  em /dashboard/... → /auth?expired=1 com o destino guardado, cookie fora;
   S4  a saída em silêncio é de facto (cookie fora), e o aviso aparece uma vez ao chegar à entrada vindo do painel;
   S5  sem sessionStorage → a sessão termina na mesma, e ao recarregar continua visitante;
   S6  a jornada: home como visitante → painel → entrada com o aviso → entra → volta ao painel;
   SR  sem rede para o Auth (Failed to fetch no logout) → a sessão termina na mesma.
  Conta própria (e um dono para o anúncio). 1280 px (o cabeçalho com o "Meu painel"). Só no laboratório.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const conta = { email: `sessao.t2266.${sufixo}@lab.vivanomads.test`, nome: "Vera Sessao Vencida", role: "tenant" as const };
const dono = { email: `dono.t2266.${sufixo}@lab.vivanomads.test`, nome: "Dono Sessao Vencida", role: "owner" as const };
const ids: Record<string, string> = {};
const AVISO = "Sua sessão de 24h expirou. Entre novamente para continuar.";
const PASSAM_24H = "24:02:00";

async function cookiesDaSessao(ctx: BrowserContext) {
  return (await ctx.cookies()).filter((c) => /^sb-.+-auth-token/.test(c.name)).map((c) => c.name);
}

/** Contexto com relógio simulado e sessão aberta. `antes` corre antes de qualquer página (ex.: tirar o sessionStorage). */
async function comSessao(browser: import("@playwright/test").Browser, antes?: (ctx: BrowserContext) => Promise<void>) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  if (antes) await antes(ctx);
  const page = await ctx.newPage();
  await page.clock.install();
  await entrarNaPagina(page, conta.email, senha);
  expect(await cookiesDaSessao(ctx), "a sessão abriu (há cookie)").not.toEqual([]);
  return { ctx, page };
}

async function abrir(page: Page, caminho: string) {
  await page.goto(caminho, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

/** Fim de facto: sem cookie da sessão e, ao recarregar, o cabeçalho é de visitante. */
async function semSessaoDeFacto(ctx: BrowserContext, page: Page, onde: string) {
  await expect.poll(() => cookiesDaSessao(ctx), { message: `${onde}: o cookie da sessão saiu`, timeout: 15_000 }).toEqual([]);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  if (!new URL(page.url()).pathname.startsWith("/auth")) {
    await expect(page.getByTestId("nav-entrar"), `${onde}: ao recarregar continua visitante`).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("nav-meu-painel")).toHaveCount(0);
  }
  expect(await cookiesDaSessao(ctx), `${onde}: o recarregar não devolveu a sessão`).toEqual([]);
}

test.describe("T2266 — E1315/E1319: a sessão que vence termina de facto, e a página pública deixa a pessoa onde está", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.conta = await criarConta(conta, senha);
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Casa Sessao ${sufixo}`, { ativo: true, preco: 3200 });
  });
  test.afterAll(async () => {
    await apagarContas([ids.conta, ids.dono]);
  });

  test("S2: em /buscar e num anúncio — sem navegação, já como visitante, cookie fora", async ({ browser }) => {
    for (const caminho of ["/buscar", `/imoveis/${ids.imovel}`]) {
      const { ctx, page } = await comSessao(browser);
      await abrir(page, caminho);
      await expect(page.getByTestId("nav-meu-painel")).toBeVisible({ timeout: 15_000 });
      await page.clock.fastForward(PASSAM_24H);
      await expect(page.getByTestId("nav-entrar")).toBeVisible({ timeout: 15_000 });
      expect(new URL(page.url()).pathname, `${caminho}: sem navegação`).toBe(caminho);
      expect(new URL(page.url()).searchParams.get("expired"), `${caminho}: não foi à entrada`).toBeNull();
      await semSessaoDeFacto(ctx, page, caminho);
      await ctx.close();
    }
  });

  test("S3: em /dashboard/... — vai para /auth?expired=1 com o destino guardado, cookie fora", async ({ browser }) => {
    const { ctx, page } = await comSessao(browser);
    await abrir(page, "/dashboard/conta/perfil?aba=dados");
    await page.clock.fastForward(PASSAM_24H);
    await page.waitForURL(/\/auth\?/, { timeout: 15_000 });
    const url = new URL(page.url());
    expect(url.searchParams.get("expired")).toBe("1");
    expect(url.searchParams.get("redirect"), "o destino guardado").toBe("/dashboard/conta/perfil?aba=dados");
    await expect(page.getByText(AVISO)).toBeVisible({ timeout: 15_000 });
    await semSessaoDeFacto(ctx, page, "/dashboard");
    await ctx.close();
  });

  test("S4 + S6: na home a saída é em silêncio e de facto; no painel vai à entrada com o aviso (uma vez), entra e volta", async ({ browser }) => {
    const { ctx, page } = await comSessao(browser);
    await abrir(page, "/");
    await expect(page.getByTestId("nav-meu-painel")).toBeVisible({ timeout: 15_000 });

    await page.clock.fastForward(PASSAM_24H);

    await expect(page.getByTestId("nav-entrar")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("nav-meu-painel")).toHaveCount(0);
    expect(new URL(page.url()).pathname, "sem navegação: continua na página inicial").toBe("/");
    await expect(page.getByText(AVISO)).toHaveCount(0);
    await semSessaoDeFacto(ctx, page, "/");

    // A sessão terminou de verdade: o painel pede a entrada, e a entrada mostra o aviso (uma vez).
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await page.waitForURL(/\/auth\?/, { timeout: 15_000 });
    expect(new URL(page.url()).searchParams.get("redirect")).toBe("/dashboard");
    await expect(page.getByText(AVISO)).toBeVisible({ timeout: 15_000 });

    // Entra e volta ao painel.
    await liberarLimiteLogin(conta.email);
    await liberarLimiteLoginIp();
    await page.goto("/auth?senha=1&redirect=%2Fdashboard", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    await expect(page.getByText(AVISO), "a marca já foi usada").toHaveCount(0);
    const campoEmail = page.locator('input[name="email"], input[type="email"]').first();
    const campoSenha = page.locator('input[name="password"], input[type="password"]').first();
    await expect(async () => {
      if (/\/dashboard/.test(new URL(page.url()).pathname)) return;
      if ((await campoEmail.inputValue({ timeout: 5_000 })) !== conta.email) await campoEmail.fill(conta.email, { timeout: 5_000 });
      if ((await campoSenha.inputValue({ timeout: 5_000 })) !== senha) await campoSenha.fill(senha, { timeout: 5_000 });
      await page.locator("form").getByRole("button", { name: /^entrar$/i }).click({ timeout: 5_000 });
      await page.waitForURL(/\/dashboard/, { timeout: 15_000 });
    }).toPass({ timeout: 50_000 });
    expect(new URL(page.url()).pathname.startsWith("/dashboard")).toBe(true);
    await ctx.close();
  });

  test("S5: sem sessionStorage a sessão termina na mesma e, ao recarregar, continua visitante", async ({ browser }) => {
    const { ctx, page } = await comSessao(browser, async (c) => {
      await c.addInitScript(() => {
        Object.defineProperty(window, "sessionStorage", {
          configurable: true,
          get() {
            throw new DOMException("bloqueado", "SecurityError");
          },
        });
      });
    });
    await abrir(page, "/");
    await expect(page.getByTestId("nav-meu-painel")).toBeVisible({ timeout: 15_000 });
    await page.clock.fastForward(PASSAM_24H);
    await expect(page.getByTestId("nav-entrar")).toBeVisible({ timeout: 15_000 });
    expect(new URL(page.url()).pathname).toBe("/");
    await semSessaoDeFacto(ctx, page, "/ sem sessionStorage");
    await ctx.close();
  });

  test("SR: sem rede para o Auth (Failed to fetch no logout) a sessão termina na mesma", async ({ browser }) => {
    const { ctx, page } = await comSessao(browser);
    await abrir(page, "/");
    await expect(page.getByTestId("nav-meu-painel")).toBeVisible({ timeout: 15_000 });
    let cortados = 0;
    await ctx.route("**/auth/v1/logout**", (r) => {
      cortados += 1;
      return r.abort("failed");
    });
    await page.clock.fastForward(PASSAM_24H);
    await expect(page.getByTestId("nav-entrar")).toBeVisible({ timeout: 15_000 });
    await semSessaoDeFacto(ctx, page, "/ sem rede");
    expect(cortados, "a revogação no servidor foi tentada (e cortada)").toBeGreaterThan(0);
    await ctx.close();
  });
  test("SRA: num anúncio, sem rede para o Auth (Failed to fetch no logout) a sessão termina na mesma", async ({ browser }) => {
    const { ctx, page } = await comSessao(browser);
    await abrir(page, `/imoveis/${ids.imovel}`);
    await expect(page.getByTestId("nav-meu-painel")).toBeVisible({ timeout: 15_000 });
    let cortados = 0;
    await ctx.route("**/auth/v1/logout**", (r) => {
      cortados += 1;
      return r.abort("failed");
    });
    await page.clock.fastForward(PASSAM_24H);
    await expect(page.getByTestId("nav-entrar")).toBeVisible({ timeout: 15_000 });
    await semSessaoDeFacto(ctx, page, "anúncio sem rede");
    expect(cortados, "a revogação no servidor foi tentada (e cortada)").toBeGreaterThan(0);
    await ctx.close();
  });
});
