import { test, expect } from "@playwright/test";

/*
  T2260 — E1308 (ORDEM-DUET-1762/1765), fecho da Pista 3: os botões sociais na página servida, os dois lados.
   - Na web, com a chave do Google ligada: "Continuar com o Google" e o aviso do e-mail aparecem (a 390 e a 1280).
   - No aplicativo (user-agent VivaNomadsApp + cookie vn_app=1, <html data-app="1">): nenhum botão social nem aviso,
     mesmo com a chave ligada, depois de o React montar; a dica do código (modo senha) para quem entrou com Google no site, sim; na web, não.
  As travas do PR leem o texto da página; os mutantes "noApp = useIsNative() && false" (mostra no app) e
  "noApp = !useIsNative()" (esconde na web) passavam-nas. Aqui a página corre.
  O lado web só tem sentido com NEXT_PUBLIC_LOGIN_GOOGLE_ATIVO=on no build; sem ela fica pulado com o motivo.
*/
const GOOGLE_LIGADO = process.env.NEXT_PUBLIC_LOGIN_GOOGLE_ATIVO === "on";
const UA_APP =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 VivaNomadsApp";

test.describe("T2260 — botões sociais: na web sim, no aplicativo não", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const w of [390, 1280]) {
    test(`web ${w} px: Google e o aviso do e-mail presentes`, async ({ page }) => {
      test.skip(!GOOGLE_LIGADO, "build sem NEXT_PUBLIC_LOGIN_GOOGLE_ATIVO=on");
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto("/auth", { waitUntil: "domcontentloaded" });
      await expect(page.locator('input[type="email"], input[name="email"]').first()).toBeVisible({ timeout: 30_000 });
      expect(await page.evaluate(() => document.documentElement.getAttribute("data-app"))).not.toBe("1");
      await expect(page.getByRole("button", { name: "Continuar com o Google" })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByTestId("aviso-email-google")).toBeVisible();
      await page.goto("/auth?senha=1", { waitUntil: "load" });
      await expect(page.getByRole("button", { name: /Esqueci minha senha/ })).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(1_000);
      await expect(page.getByTestId("dica-google-app"), "na web, a dica do app não aparece").toHaveCount(0);
    });
  }

  test("aplicativo 390 px: nenhum botão social, a dica do código presente", async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ userAgent: UA_APP, viewport: { width: 390, height: 844 } });
    await ctx.addCookies([{ name: "vn_app", value: "1", url: baseURL ?? "http://localhost:3123" }]);
    const page = await ctx.newPage();
    await page.goto("/auth", { waitUntil: "load" });
    await expect(page.locator("html")).toHaveAttribute("data-app", "1", { timeout: 30_000 });
    await expect(page.locator('input[type="email"], input[name="email"]').first()).toBeVisible({ timeout: 30_000 });
    // o efeito que decide o modo corre logo depois de hidratar: 1,5 s chega com folga para os botões aparecerem se fossem
    await page.waitForTimeout(1_500);
    await expect(page.getByRole("button", { name: /Continuar com (o )?Google|Continuar com a Apple/ })).toHaveCount(0);
    await expect(page.getByTestId("aviso-email-google")).toHaveCount(0);
    await expect(page.getByTestId("login-apple")).toHaveCount(0);
    // e o React montado sabe que é o app: no modo senha, a dica do código para quem entrou com Google no site
    await page.goto("/auth?senha=1", { waitUntil: "load" });
    await expect(page.getByTestId("dica-google-app")).toBeVisible({ timeout: 30_000 });
    await ctx.close();
  });
});
