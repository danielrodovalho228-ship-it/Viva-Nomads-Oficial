import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { gerarCodigoTotp } from "../fixtures/totp";
import { CHAVE_ANON, NO_LABORATORIO, URL_SUPABASE, apagarContas, criarAdmin, liberarLimiteLogin, liberarLimiteLoginIp, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2398 — ordem 2397, item 3 (casca do admin) @E1421 (a etiqueta do lote da ordem 2397; o item 3 não tem número próprio).
  Abaixo do computador não há barra lateral, e no app o cabeçalho não tem o ☰: a página inicial do admin era um beco.
  Agora ela lista todas as seções de gestão (as 27 páginas da barra, menos a própria Visão geral), cada uma uma vez, e
  cada uma abre. A 1280 a barra lateral é o caminho (o bloco some). Encerramentos (em Contratos) e o "Baixar CSV" (no
  Financeiro) ficam à mão a partir da seção-mãe. Capturas a 390, 768 e 1280 e no app a 390.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const email = `equipe.t2398.${sufixo}@lab.vivanomads.test`;
let id: string | undefined;
let segredo = "";

/** As 27 páginas da barra do admin menos a Visão geral (config/menu-admin.ts; a trava unitária confere a lista). */
const TOTAL_SECOES = 27;
const ALGUMAS = ["/admin/pendencias", "/admin/usuarios", "/admin/imoveis", "/admin/contratos", "/admin/financeiro", "/admin/atendimento", "/admin/solicitacoes", "/admin/sistema"];

async function entrarAdmin(page: Page) {
  await liberarLimiteLogin(email);
  await liberarLimiteLoginIp();
  await page.goto("/auth?senha=1", { waitUntil: "domcontentloaded" });
  const campoEmail = page.locator('input[name="email"], input[type="email"]').first();
  const campoSenha = page.locator('input[name="password"], input[type="password"]').first();
  await expect(async () => {
    if (/verificar-codigo|\/dashboard|\/admin/.test(page.url())) return;
    if ((await campoEmail.inputValue({ timeout: 5_000 })) !== email) await campoEmail.fill(email, { timeout: 5_000 });
    if ((await campoSenha.inputValue({ timeout: 5_000 })) !== senha) await campoSenha.fill(senha, { timeout: 5_000 });
    await page.locator("form").getByRole("button", { name: /^entrar$/i }).click({ timeout: 5_000 });
    await page.waitForURL(/verificar-codigo|\/dashboard|\/admin/, { timeout: 15_000 });
  }).toPass({ timeout: 50_000 });
  await page.evaluate(() => localStorage.setItem("vivanomads-role-asked", "1"));
  await page.goto("/admin", { waitUntil: "domcontentloaded" });
  if (/verificar-codigo/.test(page.url())) {
    await page.locator("#codigo-2fa").fill(gerarCodigoTotp(segredo));
    await page.getByRole("button", { name: /confirmar e entrar/i }).click();
    await page.waitForURL(/\/admin(?!.*verificar)/, { timeout: 30_000 });
  }
}

async function abrirInicial(page: Page) {
  await page.goto("/admin", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("admin-inicial")).toBeVisible({ timeout: 30_000 });
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

async function confereLista(page: Page) {
  const bloco = page.getByTestId("admin-secoes");
  await expect(bloco, "o bloco das seções de gestão").toBeVisible();
  const links = bloco.getByTestId("admin-secao-link");
  await expect(links).toHaveCount(TOTAL_SECOES);
  const hrefs = await links.evaluateAll((els) => els.map((e) => e.getAttribute("href")));
  expect(new Set(hrefs).size, "nenhuma seção repetida").toBe(TOTAL_SECOES);
  for (const h of ALGUMAS) expect(hrefs, h).toContain(h);
  for (const l of await links.all()) expect((await l.boundingBox())!.height, "toque de 44 px").toBeGreaterThanOrEqual(44);
}

test.describe("T2398 — ordem 2397 item 3: a inicial do admin leva a todas as seções @E1421", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.beforeAll(async () => {
    id = await criarAdmin(email, "[TESTE QA] Rui Gestão", senha);
    const c = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    const { error: eLogin } = await c.auth.signInWithPassword({ email, password: senha });
    if (eLogin) throw eLogin;
    const { data: fator, error: eEnroll } = await c.auth.mfa.enroll({ factorType: "totp", friendlyName: "t2398" });
    if (eEnroll) throw eEnroll;
    segredo = fator!.totp.secret;
    const { data: desafio } = await c.auth.mfa.challenge({ factorId: fator!.id });
    const { error: eVer } = await c.auth.mfa.verify({ factorId: fator!.id, challengeId: desafio!.id, code: gerarCodigoTotp(segredo) });
    if (eVer) throw eVer;
  });
  test.afterAll(async () => {
    if (id) await apagarContas([id]);
  });

  for (const largura of [390, 768]) {
    test(`${largura} px — a inicial lista as ${TOTAL_SECOES} seções e cada uma abre`, async ({ page }, info) => {
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 1024 });
      await entrarAdmin(page);
      await abrirInicial(page);
      await confereLista(page);
      await info.attach(`admin-inicial-${largura}.png`, { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
      // Usuários abre a partir da inicial; Contratos leva aos Encerramentos; o Financeiro tem o "Baixar CSV".
      await page.getByTestId("admin-secoes").locator('[data-href="/admin/usuarios"]').click();
      await page.waitForURL(/\/admin\/usuarios/, { timeout: 30_000 });
      await abrirInicial(page);
      await page.getByTestId("admin-secoes").locator('[data-href="/admin/contratos"]').click();
      await page.waitForURL(/\/admin\/contratos/, { timeout: 30_000 });
      await expect(page.getByTestId("admin-link-encerramentos")).toBeVisible({ timeout: 30_000 });
      await abrirInicial(page);
      await page.getByTestId("admin-secoes").locator('[data-href="/admin/financeiro"]').click();
      await page.waitForURL(/\/admin\/financeiro/, { timeout: 30_000 });
      await expect(page.getByText("Baixar CSV")).toBeVisible({ timeout: 30_000 });
    });
  }

  test("1280 px — a barra lateral é o caminho; o bloco da inicial some", async ({ page }, info) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await entrarAdmin(page);
    await abrirInicial(page);
    await expect(page.getByTestId("barra-lateral")).toBeVisible();
    await expect(page.getByTestId("admin-secoes")).toBeHidden();
    await info.attach("admin-inicial-1280.png", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
  });

  test("app a 390 px — sem o ☰, a inicial lista as seções", async ({ browser }, info) => {
    // A entrada (senha + código de 2 etapas) é feita no navegador: no app, a tela do código é "só do site" e o aviso
    // "Esta parte fica no site" fica por cima dela. A sessão já com as 2 etapas passa para o app.
    const site = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const pSite = await site.newPage();
    await entrarAdmin(pSite);
    await abrirInicial(pSite);
    const estado = await site.storageState();
    await site.close();
    const ctx = await browser.newContext({ storageState: estado, viewport: { width: 390, height: 844 }, userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7) Mobile VivaNomadsApp/1.0 (expo)" });
    const page = await ctx.newPage();
    await abrirInicial(page);
    await expect(page.locator("html")).toHaveAttribute("data-app", "1");
    await expect(page.getByTestId("admin-abrir-menu")).toBeHidden();
    await confereLista(page);
    await info.attach("admin-inicial-app-390.png", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
    await ctx.close();
  });
});
