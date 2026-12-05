import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, liberarLimiteLogin, liberarLimiteLoginIp, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";
import { MOTIVOS_PELO_DESTINO, motivoDaEntrada } from "../../../src/lib/auth/entrada";

/*
  T2275 — E1295 (P1, a parte de login; ajuste 1 do coordenador de 03/12): quem chega SEM SESSÃO pelo "Pedir ajuda para
  publicar" (/para-proprietarios) lê na entrada o que vem a seguir — o texto da ajuda do E1311, não o de anunciar — e,
  depois de entrar, cai direto no Passo 1 com o formulário "Publicamos para você" aberto e à vista. Antes, o proxy punha
  ?motivo=anunciar e esse motivo mandava. A t2252 prova o caminho de quem já tem sessão. 390 px. Só no laboratório.
*/
test.describe("T2275 — E1295: pedir ajuda sem sessão — o texto da ajuda na entrada e o formulário depois de entrar", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (contas de teste).");
  test.describe.configure({ mode: "serial", timeout: 120_000 });
  const senha = novaSenha();
  const dono = { email: `e1295.ajuda.${novoSufixo()}@lab.vivanomads.test`, id: "" };

  test.beforeAll(async () => {
    dono.id = await criarConta({ email: dono.email, nome: "Dona Ajuda Sem Sessão", role: "owner" }, senha);
  });
  test.afterAll(async () => {
    await apagarContas([dono.id]);
  });

  test("sem sessão: a entrada diz o texto da ajuda; depois de entrar, o Passo 1 abre com o formulário à vista", async ({ browser }) => {
    await liberarLimiteLogin(dono.email);
    await liberarLimiteLoginIp();
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    try {
      await page.goto("/para-proprietarios", { waitUntil: "domcontentloaded" });
      await page.getByTestId("proprietarios-pedir-ajuda").click();
      await expect.poll(() => new URL(page.url()).pathname, { timeout: 30_000 }).toBe("/auth");
      await expect(page.getByText(MOTIVOS_PELO_DESTINO.ajudaParaPublicar), "a entrada diz o que vem a seguir (a ajuda)").toBeVisible({ timeout: 20_000 });
      await expect(page.getByText(motivoDaEntrada("anunciar")!), "não o texto de anunciar").toHaveCount(0);

      // Entrar com a senha (a conta de teste) pela mesma entrada, que guarda o destino.
      await page.getByRole("button", { name: /Entrar com senha/i }).or(page.getByRole("link", { name: /Entrar com senha/i })).first().click();
      const campoEmail = page.locator('input[name="email"], input[type="email"]').first();
      const campoSenha = page.locator('input[name="password"], input[type="password"]').first();
      await expect(async () => {
        if (/\/dashboard/.test(new URL(page.url()).pathname)) return;
        if ((await campoEmail.inputValue({ timeout: 5_000 })) !== dono.email) await campoEmail.fill(dono.email, { timeout: 5_000 });
        if ((await campoSenha.inputValue({ timeout: 5_000 })) !== senha) await campoSenha.fill(senha, { timeout: 5_000 });
        await page.locator("form").getByRole("button", { name: /^entrar$/i }).click({ timeout: 5_000 });
        await page.waitForURL(/\/dashboard/, { timeout: 15_000 });
      }).toPass({ timeout: 50_000 });

      await expect(page, "depois de entrar, direto ao destino fixo da ajuda").toHaveURL(/\/dashboard\/imoveis\/novo\?etapa=tipo&ajuda=1$/, { timeout: 30_000 });
      await noPasso(page, "tipo", 30_000);
      const caixa = page.getByTestId("ajuda-publicar");
      await expect(caixa).toBeVisible({ timeout: 20_000 });
      await expect(caixa).toBeInViewport({ ratio: 0.3 });
    } finally {
      await ctx.close();
    }
  });

  test("A6: destino com o mesmo prefixo mas outro caminho (com ajuda=1) mantém o texto de anunciar", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    try {
      for (const destino of ["/dashboard/imoveis/novox?etapa=tipo&ajuda=1", "/dashboard/imoveis/novo/outro?etapa=tipo&ajuda=1"]) {
        await page.goto(`/auth?redirect=${encodeURIComponent(destino)}&motivo=anunciar`, { waitUntil: "domcontentloaded" });
        await expect(page.getByText(motivoDaEntrada("anunciar")!), `o texto de anunciar: ${destino}`).toBeVisible({ timeout: 20_000 });
        await expect(page.getByText(MOTIVOS_PELO_DESTINO.ajudaParaPublicar), `não o da ajuda: ${destino}`).toHaveCount(0);
      }
    } finally {
      await ctx.close();
    }
  });
});
