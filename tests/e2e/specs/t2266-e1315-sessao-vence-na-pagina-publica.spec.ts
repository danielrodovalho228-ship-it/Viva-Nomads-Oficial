import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrarNaPagina, liberarLimiteLogin, liberarLimiteLoginIp, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2266 — E1315 (S6 da especificação do coordenador, ORDEM-DUET-1820), com relógio simulado: uma pessoa com sessão
  abre a página inicial, passam as 24 horas, e ela continua na página inicial como visitante, sem o "Meu painel" (o
  nome/avatar) no cabeçalho. Depois abre o painel: vai para a entrada com o aviso das 24h, entra e volta ao painel.
  Conta própria. 1280 px (o cabeçalho com o "Meu painel"). Só no laboratório.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const conta = { email: `sessao.t2266.${sufixo}@lab.vivanomads.test`, nome: "Vera Sessao Vencida", role: "tenant" as const };
const ids: Record<string, string> = {};
const AVISO = "Sua sessão de 24h expirou. Entre novamente para continuar.";

test.describe("T2266 — E1315: a sessão que vence numa página pública", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.conta = await criarConta(conta, senha);
  });
  test.afterAll(async () => {
    await apagarContas([ids.conta]);
  });

  test("na página inicial fica como visitante; no painel vai à entrada com o aviso, entra e volta", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.clock.install();
    await entrarNaPagina(page, conta.email, senha);

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    await expect(page.getByTestId("nav-meu-painel")).toBeVisible({ timeout: 15_000 });

    // Passam as 24 horas (o vigia confere a cada minuto).
    await page.clock.fastForward("24:02:00");

    await expect(page.getByTestId("nav-entrar")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("nav-meu-painel")).toHaveCount(0);
    expect(new URL(page.url()).pathname, "sem navegação: continua na página inicial").toBe("/");
    await expect(page.getByText(AVISO)).toHaveCount(0);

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
});
