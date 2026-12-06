import { test, expect, type Page, type Route } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, liberarLimiteCodigo, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/** A chave do último envio (src/lib/auth/codigo-entre-abas.ts). */
const CHAVE_ENVIO = "vn-codigo-ultimo-envio";

/**
 * T2236 — E1309 (especificação do coordenador, resposta-coordenador-03-12-e1309-tela-codigo.md): a tela do código de
 * acesso nunca envia um código por iniciativa própria. "Entrar" confere sempre no servidor; o relógio da aba não decide.
 *
 * Tudo no caminho RENDERIZADO: a tela que /auth monta, com cliques de verdade.
 * - L2–L6: a rede da tela é observada e respondida aqui (a rota /api/auth/codigo e a conferência /auth/v1/verify),
 *   para contar os envios e dar ao "Entrar" a resposta que o Supabase dá a um código errado, vencido ou trocado
 *   (é a mesma: otp_expired, "Token has expired or is invalid"). Correm em qualquer ambiente.
 * - L7: o caso do Zeus no laboratório, com o Supabase local de verdade e códigos reais.
 *
 * Na main antes da correção, L2, L4, L5, L6 e L7 ficam vermelhos (a prova de que a trava morde).
 */

const RECUSA_DO_SUPABASE = {
  status: 403,
  contentType: "application/json",
  body: JSON.stringify({ code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid", message: "Token has expired or is invalid" }),
};

const TXT = {
  soValeOUltimo: "Só vale o último código que enviamos. Ele vale por 10 minutos.",
  vencidoOuTrocado: "Este código venceu ou foi trocado por um mais novo. Use o último código que chegou no seu e-mail ou peça outro.",
  errado: "Código incorreto ou vencido. Confira os 6 dígitos ou peça um novo código.",
  novoEnviado: "Enviamos um novo código. Use só o mais recente.",
  maisNovo: "Um código mais novo foi pedido. Use o último que chegou no seu e-mail.",
  antigoAutomatico: "Código vencido: enviamos um novo",
};

/** Conta os envios (POST /api/auth/codigo) e as conferências (POST /auth/v1/verify) desta página. */
type Rede = { envios: number; conferencias: number; atrasoEnvioMs: number };

async function observarRede(page: Page, opcoes: { simular: boolean }): Promise<Rede> {
  const rede: Rede = { envios: 0, conferencias: 0, atrasoEnvioMs: 0 };
  await page.route("**/api/auth/codigo", async (route: Route) => {
    if (route.request().method() !== "POST") return route.continue();
    rede.envios++;
    if (rede.atrasoEnvioMs) await new Promise((r) => setTimeout(r, rede.atrasoEnvioMs));
    if (opcoes.simular) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
    return route.continue();
  });
  await page.route("**/auth/v1/verify**", async (route: Route) => {
    if (route.request().method() !== "POST") return route.continue();
    rede.conferencias++;
    if (opcoes.simular) return route.fulfill(RECUSA_DO_SUPABASE);
    return route.continue();
  });
  return rede;
}

/** /auth → e-mail → "Continuar" até o campo do código abrir (a 1ª carga fria pode clicar antes da hidratação). */
async function abrirCodigo(page: Page, email: string) {
  await page.goto("/auth", { waitUntil: "domcontentloaded" });
  const tela = page.getByTestId("login-por-codigo");
  await expect(async () => {
    if (await page.getByTestId("campo-codigo").isVisible()) return;
    const campo = tela.getByPlaceholder("E-mail");
    if ((await campo.inputValue({ timeout: 4_000 })) !== email) await campo.fill(email, { timeout: 4_000 });
    await tela.getByRole("button", { name: "Continuar" }).click({ timeout: 4_000 });
    await expect(page.getByTestId("campo-codigo")).toBeVisible({ timeout: 8_000 });
  }).toPass({ timeout: 45_000 });
}

const entrar = (page: Page) => page.getByRole("button", { name: "Entrar", exact: true });
const reenviar = (page: Page) => page.getByRole("button", { name: /Reenviar código/ });

test.describe("T2236 — E1309: a tela do código nunca envia sozinha", () => {
  test.use({ viewport: { width: 390, height: 844 }, actionTimeout: 15_000, navigationTimeout: 30_000 });

  test("L2: 'Entrar' com o relógio da aba além dos 10 min confere no servidor e não envia", async ({ page }) => {
    test.setTimeout(90_000);
    await page.clock.install();
    const rede = await observarRede(page, { simular: true });
    await abrirCodigo(page, `l2.${novoSufixo()}@lab.vivanomads.test`);
    const enviosAntes = rede.envios;
    await page.clock.fastForward(11 * 60_000);
    await page.getByTestId("campo-codigo").fill("123456");
    await entrar(page).click();
    // O comportamento primeiro: uma conferência no servidor, nenhum envio.
    await expect.poll(() => rede.conferencias + (rede.envios - enviosAntes), { timeout: 15_000 }).toBeGreaterThan(0);
    await page.waitForTimeout(1_000);
    expect(rede.envios - enviosAntes, "Entrar não pode pedir código").toBe(0);
    expect(rede.conferencias, "Entrar tem de conferir no servidor").toBe(1);
    await expect(page.getByText(TXT.antigoAutomatico)).toHaveCount(0);
    // L3 junto: a resposta de vencido/trocado mostra a frase certa (a aba sabe que o código dela já passou da validade).
    await expect(page.getByTestId("auth-erro")).toHaveText(TXT.vencidoOuTrocado, { timeout: 15_000 });
    await expect(page.getByText(TXT.soValeOUltimo)).toBeVisible();
  });

  test("L3: código recusado pelo servidor (sem troca à vista) mostra a frase de hoje e não envia", async ({ page }) => {
    const rede = await observarRede(page, { simular: true });
    await abrirCodigo(page, `l3.${novoSufixo()}@lab.vivanomads.test`);
    const enviosAntes = rede.envios;
    await page.getByTestId("campo-codigo").fill("000000");
    await entrar(page).click();
    await expect(page.getByTestId("auth-erro")).toHaveText(TXT.errado, { timeout: 15_000 });
    expect(rede.conferencias).toBe(1);
    expect(rede.envios - enviosAntes).toBe(0);
    await expect(reenviar(page)).toBeVisible();
  });

  test("L4: dois toques rápidos no Reenviar = um envio; o botão fica desligado enquanto corre", async ({ page }) => {
    test.setTimeout(90_000);
    await page.clock.install();
    const rede = await observarRede(page, { simular: true });
    await abrirCodigo(page, `l4.${novoSufixo()}@lab.vivanomads.test`);
    await page.clock.fastForward(61_000);
    await expect(reenviar(page)).toBeEnabled({ timeout: 10_000 });
    const enviosAntes = rede.envios;
    rede.atrasoEnvioMs = 2_000;
    // Dois toques no mesmo instante (o segundo antes de o React redesenhar o botão).
    await reenviar(page).evaluate((b: HTMLButtonElement) => {
      b.click();
      b.click();
    });
    // Desligado ENQUANTO o envio corre (a resposta demora 2 s; a espera dos 60 s só começa depois dela).
    await expect(reenviar(page)).toBeDisabled({ timeout: 500 });
    await expect(page.getByText(TXT.novoEnviado)).toBeVisible({ timeout: 15_000 });
    expect(rede.envios - enviosAntes, "dois toques, um envio").toBe(1);
  });

  test("L5: a espera do Reenviar aparece com os segundos certos", async ({ page }) => {
    test.setTimeout(90_000);
    await page.clock.install();
    await observarRede(page, { simular: true });
    await abrirCodigo(page, `l5.${novoSufixo()}@lab.vivanomads.test`);
    // Relógio parado: só anda quando a spec manda.
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 200));
    const espera = page.getByTestId("reenvio-espera");
    await expect(espera).toHaveText(/^Você pode pedir outro código em (59|60) s\.$/);
    const n = Number((await espera.textContent())!.match(/em (\d+) s/)![1]);
    await expect(reenviar(page)).toBeDisabled();
    // Os segundos são os que faltam de verdade: a n−1 segundos falta 1 s e o botão continua desligado…
    await page.clock.fastForward((n - 1) * 1000);
    await expect(espera).toHaveText("Você pode pedir outro código em 1 s.");
    await expect(reenviar(page)).toBeDisabled();
    // …e no segundo seguinte o botão liga e a frase sai.
    await page.clock.fastForward(1000);
    await expect(reenviar(page)).toBeEnabled({ timeout: 10_000 });
    await expect(espera).toHaveCount(0);
  });

  for (const [modo, bloquear] of [
    ["só pelo canal (armazenamento bloqueado)", "armazenamento"],
    ["só pelo armazenamento (sem canal)", "canal"],
  ] as const) {
    test(`L6: entre abas ${modo} — A envia, B mostra o aviso`, async ({ context }) => {
      test.setTimeout(120_000);
      await context.addInitScript((qual: string) => {
        if (qual === "canal") Object.defineProperty(window, "BroadcastChannel", { value: undefined, configurable: true });
        else
          Object.defineProperty(window, "localStorage", {
            get: () => {
              throw new DOMException("bloqueado", "SecurityError");
            },
            configurable: true,
          });
      }, bloquear);
      const email = `l6${bloquear}.${novoSufixo()}@lab.vivanomads.test`;
      const b = await context.newPage();
      await observarRede(b, { simular: true });
      await abrirCodigo(b, email);
      const a = await context.newPage();
      await observarRede(a, { simular: true });
      await abrirCodigo(a, email);
      await expect(b.getByText(TXT.maisNovo)).toBeVisible({ timeout: 15_000 });
      await expect(a.getByText(TXT.maisNovo)).toHaveCount(0);
    });
  }

  test("L6: entre abas — A envia, B mostra o aviso de código mais novo", async ({ context }) => {
    test.setTimeout(120_000);
    const email = `l6.${novoSufixo()}@lab.vivanomads.test`;
    const b = await context.newPage();
    await observarRede(b, { simular: true });
    await abrirCodigo(b, email);
    await expect(b.getByText(TXT.maisNovo)).toHaveCount(0);
    const a = await context.newPage();
    await observarRede(a, { simular: true });
    await abrirCodigo(a, email);
    await expect(b.getByText(TXT.maisNovo)).toBeVisible({ timeout: 15_000 });
    await expect(a.getByText(TXT.maisNovo)).toHaveCount(0);
    // B tenta o código dela (o antigo): a recusa diz que foi trocado.
    await b.getByTestId("campo-codigo").fill("111111");
    await entrar(b).click();
    await expect(b.getByTestId("auth-erro")).toHaveText(TXT.vencidoOuTrocado, { timeout: 15_000 });
  });

  // Fecho da Pista 3 (mordida do PR 4330, mutantes Q11 e Q12): o REENVIO também conta entre abas. B vê o aviso,
  // reenvia: o aviso de B sai (o código de B é agora o mais novo) e A, que ficou para trás, passa a mostrá-lo.
  test("L6: B reenvia depois do aviso — o aviso sai de B e passa para A", async ({ context }) => {
    test.setTimeout(120_000);
    const email = `l6r.${novoSufixo()}@lab.vivanomads.test`;
    const b = await context.newPage();
    await b.clock.install();
    await observarRede(b, { simular: true });
    await abrirCodigo(b, email);
    const a = await context.newPage();
    await observarRede(a, { simular: true });
    await abrirCodigo(a, email);
    await expect(b.getByText(TXT.maisNovo)).toBeVisible({ timeout: 15_000 });
    await expect(a.getByText(TXT.maisNovo)).toHaveCount(0);
    // B espera os 60 s do Reenviar (no relógio dela) e reenvia: o envio de B passa a ser o mais novo.
    await b.clock.fastForward(61_000);
    await expect(reenviar(b)).toBeEnabled({ timeout: 10_000 });
    await reenviar(b).click();
    await expect(b.getByText(TXT.novoEnviado)).toBeVisible({ timeout: 15_000 });
    await expect(b.getByText(TXT.maisNovo), "o aviso de B sai: o código dela é o mais novo").toHaveCount(0);
    await expect(a.getByText(TXT.maisNovo), "A fica para trás e é avisada").toBeVisible({ timeout: 15_000 });
  });

  test("C2: 'Usar outro e-mail' apaga do armazenamento o último envio (e o e-mail)", async ({ page }) => {
    await observarRede(page, { simular: true });
    const email = `c2.${novoSufixo()}@lab.vivanomads.test`;
    await abrirCodigo(page, email);
    const guardado = await page.evaluate((k) => localStorage.getItem(k), CHAVE_ENVIO);
    expect(guardado, "o envio fica anunciado enquanto o código está aberto").toContain(email);
    await page.getByRole("button", { name: "Usar outro e-mail" }).click();
    expect(await page.evaluate((k) => localStorage.getItem(k), CHAVE_ENVIO)).toBeNull();
  });

  test("L6: sem armazenamento nem canal entre abas, a tela funciona (só sem o aviso)", async ({ page }) => {
    const erros: string[] = [];
    page.on("pageerror", (e) => erros.push(e.message));
    await page.addInitScript(() => {
      const bloqueado = () => {
        throw new DOMException("bloqueado", "SecurityError");
      };
      Object.defineProperty(window, "localStorage", { get: bloqueado, configurable: true });
      Object.defineProperty(window, "BroadcastChannel", { value: undefined, configurable: true });
    });
    const rede = await observarRede(page, { simular: true });
    await abrirCodigo(page, `l6b.${novoSufixo()}@lab.vivanomads.test`);
    // O envio correu sem erro (o anúncio entre abas falhou em silêncio).
    await expect(page.getByTestId("auth-erro")).toHaveCount(0);
    await page.getByTestId("campo-codigo").fill("000000");
    await entrar(page).click();
    await expect(page.getByTestId("auth-erro")).toHaveText(TXT.errado, { timeout: 15_000 });
    expect(rede.conferencias).toBe(1);
    expect(erros, erros.join("\n")).toEqual([]);
    await expect(page.getByText(TXT.soValeOUltimo)).toBeVisible();
  });
});

test.describe("T2236 — L7: o caso do Zeus no laboratório", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (Supabase local e códigos reais).");
  test.use({ viewport: { width: 390, height: 844 }, actionTimeout: 15_000, navigationTimeout: 30_000 });

  const senha = novaSenha();
  const conta = { email: `zeus.t2236.${novoSufixo()}@lab.vivanomads.test`, nome: "Zeus Codigo", role: "tenant" as const };
  let contaId: string | undefined;

  test.beforeAll(async () => {
    contaId = await criarConta(conta, senha);
  });

  test.afterAll(async () => {
    await apagarContas([contaId]);
  });

  test("L7: aba antiga além dos 10 min recebe o código pedido noutro sítio e 'Entrar' faz entrar, sem envio novo", async ({ page }) => {
    test.setTimeout(150_000);
    await liberarLimiteCodigo();
    await page.clock.install();
    const rede = await observarRede(page, { simular: false });
    // 18:24 — a aba antiga pede o código e fica aberta.
    await abrirCodigo(page, conta.email);
    // Passa mais de 1 h no relógio desta aba.
    await page.clock.fastForward(95 * 60_000);
    // 19:54 — um código novo é pedido noutro sítio (outra aba, outro aparelho): o último código válido é este.
    await liberarLimiteCodigo();
    const { data, error } = await adm().auth.admin.generateLink({ type: "magiclink", email: conta.email });
    expect(error, error?.message).toBeNull();
    const codigoNovo = data?.properties?.email_otp as string;
    expect(codigoNovo).toMatch(/^\d{6}$/);
    const enviosAntes = rede.envios;
    // 19:58 — na aba antiga, digita o código válido e toca em "Entrar".
    await page.getByTestId("campo-codigo").fill(codigoNovo);
    await entrar(page).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/auth") || u.pathname === "/auth/intencao", { timeout: 45_000 });
    expect(rede.envios - enviosAntes, "a aba antiga não pode pedir código sozinha").toBe(0);
    expect(rede.conferencias).toBe(1);
    // Correção 2 (ORDEM-1753): depois de entrar, o e-mail não fica no armazenamento.
    expect(await page.evaluate((k) => localStorage.getItem(k), CHAVE_ENVIO)).toBeNull();
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(page).not.toHaveURL(/\/auth/);
  });
});
