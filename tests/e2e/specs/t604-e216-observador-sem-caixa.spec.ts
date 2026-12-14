// Portão pós-#1509/#1512 (Pista C, 29/10): E228 (links da auditoria) e botões do observador da QA; roda no lab-crítico deste PR.
import { test, expect, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { gerarCodigoTotp } from "../fixtures/totp";
import { authFile } from "../fixtures/auth";
import { CHAVE_ANON, NO_LABORATORIO, URL_SUPABASE, adm, apagarContas, criarConta, liberarLimiteLogin, liberarLimiteLoginIp, novaSenha, novoSufixo } from "../fixtures/laboratorio";

// Regressão dos merges #1472–#1479 (Pista C, 29/10): a suíte completa estoura o tempo antes de chegar aqui; roda no portão do PR.
/*
  T604 — E216: o admin observador da QA (profiles.qa_admin) não vê o link "Caixa dos Sócios" na barra do admin (a página
  é fechada para ele), nem na Visão geral. O admin comum continua vendo o link. 1280 e 390.
  E591: no lugar da Caixa, a barra do observador tem "Premissas (leitura)" (/admin/premissas: o modelo do /simulacao em
  leitura, sem código); em /admin/socios ele vê o aviso com o motivo e o caminho. O admin comum não tem essa entrada.
  Central, fatia 0: o grupo Equipe ganhou o "Registo de acções" (só leitura); o observador vê-o como o admin comum.
  Central, fatia 4d: sem a permissão de dinheiro, "Dinheiro e documentos" some da barra do observador e, aberta à mão,
  a tela mostra só o aviso, sem valores. Fatia 4e: o mesmo para as "Investigações e rasto" (sem procurar nem registar).
  Reconferência do E216 pedida pela vigia (31/10): rodada de novo no lab-crítico sobre a main atual.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const emailObs = `qa+t604${sufixo}-observador@lab.vivanomads.test`;
const ids: Record<string, string> = {};
let segredo = "";

/** Login por senha (aal1) e o código do autenticador no /admin (aal2), como a QA entra. */
async function entrarObservador(browser: Browser, largura: 390 | 1280): Promise<Page> {
  await liberarLimiteLogin(emailObs);
  await liberarLimiteLoginIp();
  const ctx = await browser.newContext({ viewport: { width: largura, height: largura === 390 ? 844 : 900 } });
  const page = await ctx.newPage();
  await page.goto("/auth?senha=1", { waitUntil: "domcontentloaded" });
  const campoEmail = page.locator('input[name="email"], input[type="email"]').first();
  const campoSenha = page.locator('input[name="password"], input[type="password"]').first();
  await expect(async () => {
    if (/verificar-codigo|\/dashboard|\/admin/.test(page.url())) return;
    if ((await campoEmail.inputValue({ timeout: 5_000 })) !== emailObs) await campoEmail.fill(emailObs, { timeout: 5_000 });
    if ((await campoSenha.inputValue({ timeout: 5_000 })) !== senha) await campoSenha.fill(senha, { timeout: 5_000 });
    await page.locator("form").getByRole("button", { name: /^entrar$/i }).click({ timeout: 5_000 });
    await page.waitForURL(/verificar-codigo|\/dashboard|\/admin/, { timeout: 15_000 });
  }).toPass({ timeout: 50_000 });
  await page.goto("/admin/agentes", { waitUntil: "domcontentloaded" });
  if (/verificar-codigo/.test(page.url())) {
    await page.locator("#codigo-2fa").fill(gerarCodigoTotp(segredo));
    await page.getByRole("button", { name: /confirmar e entrar/i }).click();
    await page.waitForURL(/\/admin\/agentes/, { timeout: 30_000 });
  }
  return page;
}

async function menuDoAdmin(page: Page, largura: 390 | 1280) {
  if (largura === 390) await page.getByTestId("admin-abrir-menu").click();
  const menu = page.getByTestId("menu-cascata").filter({ visible: true });
  await expect(menu).toHaveCount(1, { timeout: 30_000 });
  // Em /admin/agentes o grupo Equipe abre sozinho no computador; no celular os grupos vêm recolhidos.
  const equipe = menu.locator("li[data-menu-grupo] > button").filter({ hasText: "Equipe" }).first();
  if ((await equipe.getAttribute("aria-expanded")) === "false") await equipe.click();
  await expect(menu.locator('a[href="/admin/agentes"]')).toBeVisible({ timeout: 15_000 });
  return menu;
}

test.describe("T604 — E216: admin observador sem 'Caixa dos Sócios' na barra e na Visão geral", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  test.beforeAll(async () => {
    ids.obs = await criarConta({ email: emailObs, nome: "Olga Observadora", role: "tenant" }, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.obs);
    // Só cabe um observador por vez (promover_qa_admin): espera outra spec (t596, t601, t650, t655) soltar o dela.
    test.setTimeout(300_000);
    await expect
      .poll(async () => (await adm().rpc("promover_qa_admin", { p_id: ids.obs })).error?.message ?? "ok", { timeout: 180_000, intervals: [5_000] })
      .toBe("ok");
    // 2FA próprio pelo fluxo do Supabase (enroll → challenge → verify); o segredo fica só aqui.
    const c = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    const { error: eLogin } = await c.auth.signInWithPassword({ email: emailObs, password: senha });
    if (eLogin) throw eLogin;
    const { data: fator, error: eEnroll } = await c.auth.mfa.enroll({ factorType: "totp", friendlyName: "qa-observador-t604" });
    if (eEnroll) throw eEnroll;
    segredo = fator!.totp.secret;
    const { data: desafio } = await c.auth.mfa.challenge({ factorId: fator!.id });
    const { error: eVer } = await c.auth.mfa.verify({ factorId: fator!.id, challengeId: desafio!.id, code: gerarCodigoTotp(segredo) });
    if (eVer) throw eVer;
  });
  test.afterAll(async () => {
    if (ids.obs) await adm().rpc("revogar_qa_admin", { p_id: ids.obs });
    await apagarContas([ids.obs]);
  });

  for (const largura of [1280, 390] as const) {
    test(`${largura} px — observador: Equipe sem a Caixa (Central de Agentes, Registo de acções e Premissas); nada da Caixa na Visão geral`, async ({ browser }) => {
      const page = await entrarObservador(browser, largura);
      const menu = await menuDoAdmin(page, largura);
      await expect(menu.locator('a[href="/admin/socios"]')).toHaveCount(0);
      await expect(menu.getByText("Caixa dos Sócios", { exact: true })).toHaveCount(0);
      // E591: as premissas em leitura, no lugar da Caixa.
      await expect(menu.locator('a[href="/admin/premissas"]')).toHaveText("Premissas (leitura)");
      await expect(menu.locator('a[href="/admin/registo"]')).toHaveText("Registo de acções");
      // Central 3b: o observador vê quem é da equipe (só leitura).
      await expect(menu.locator('a[href="/admin/equipe"]')).toHaveText("Pessoas da equipe");
      // ASSERÇÃO ALTERADA (Central 4d): sem a permissão de dinheiro, "Dinheiro e documentos" não aparece na barra.
      await expect(menu.locator('a[href="/admin/dinheiro"]')).toHaveCount(0);
      // ASSERÇÃO ALTERADA (Central 4e): as investigações abrem dados de pessoas; não aparecem na barra do observador.
      await expect(menu.locator('a[href="/admin/rasto"]')).toHaveCount(0);
      await page.screenshot({ path: `${SAIDA}/t604-observador-menu-${largura}.png` });
      await page.goto("/admin", { waitUntil: "domcontentloaded" });
      await expect(page.locator("main h1").first()).toBeVisible({ timeout: 30_000 });
      await expect(page.getByText(/Caixa dos Sócios/)).toHaveCount(0);
      // E591: /admin/socios mostra o aviso (sem nada da Caixa) e /admin/premissas abre o modelo em leitura.
      await page.goto("/admin/socios", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("caixa-restrita-qa")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByText("Novo envio")).toHaveCount(0);
      await page.getByTestId("caixa-restrita-qa").getByRole("link", { name: /Abrir as premissas/ }).click();
      await expect(page).toHaveURL(/\/admin\/premissas$/, { timeout: 30_000 });
      await expect(page.getByTestId("premissas-leitura")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId("premissas-leitura")).toContainText("Simulação do negócio");
      await page.screenshot({ path: `${SAIDA}/t604-observador-premissas-${largura}.png` });
      // Central 4d: aberta à mão, a tela do dinheiro mostra só o aviso, sem nenhum valor.
      await page.goto("/admin/dinheiro", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("dinheiro-restrito")).toContainText("O seu acesso é de observador", { timeout: 30_000 });
      await expect(page.getByTestId("central-dinheiro")).toHaveCount(0);
      // Central 4e: aberta à mão, a tela do rasto mostra só o aviso; não procura, não lê, não regista.
      await page.goto("/admin/rasto?caso=VN-CT-00000000", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("rasto-restrito")).toContainText("O seu acesso é de observador", { timeout: 30_000 });
      await expect(page.getByTestId("central-rasto")).toHaveCount(0);
      await page.context().close();
    });
  }

  test("1280 px — admin comum: a Caixa dos Sócios continua na barra", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: authFile("admin"), viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto("/admin/agentes", { waitUntil: "domcontentloaded" });
    const menu = await menuDoAdmin(page, 1280);
    await expect(menu.locator('a[href="/admin/socios"]')).toHaveText("Caixa dos Sócios");
    // E591: a entrada das premissas em leitura é só do observador; o admin comum segue pela porta dos sócios.
    await expect(menu.locator('a[href="/admin/premissas"]')).toHaveCount(0);
    await page.goto("/admin/premissas", { waitUntil: "domcontentloaded" });
    await expect(page).not.toHaveURL(/\/admin\/premissas/, { timeout: 30_000 });
    await ctx.close();
  });
});
