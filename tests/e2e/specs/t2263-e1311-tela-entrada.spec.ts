import { test, expect, type Page } from "@playwright/test";
import { TAMANHO_CODIGO } from "../../../src/lib/seguranca/codigo-acesso";
import { NO_LABORATORIO, apagarContas, criarConta, liberarLimiteCodigo, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2263 — E1311 (ORDEM-DUET-1770/1787), a tela de entrada na página servida, a 1440 e a 390:
   - a ordem do passo do e-mail: título → Google → Apple → "ou" → e-mail → Continuar → nota "Sem senha" → Termos
     (com os botões que as flags deste build ligarem; sem nenhum, nem o "ou");
   - a foto é a sala do acervo (banner-simulador), sem a da pessoa junto à janela; no telemóvel, um cartão só no passo
     do e-mail; no computador, a metade esquerda;
   - o código é UM campo real (one-time-code, um nome para o leitor de ecrã); colar "123 456" ou "123-456" enche as
     TAMANHO_CODIGO caixas; apagar anda para trás.
  As quatro combinações de flags provam-se nas travas puras (e1311-entrada.test.ts, F1): as flags são do build.
*/

async function topo(page: Page, sel: ReturnType<Page["getByTestId"]>): Promise<number> {
  const b = await sel.boundingBox();
  expect(b, "elemento sem caixa").not.toBeNull();
  return b!.y;
}

async function pedirCodigo(page: Page, email: string): Promise<void> {
  await liberarLimiteCodigo();
  const tela = page.getByTestId("login-por-codigo");
  await expect(async () => {
    if (await page.getByTestId("campo-codigo").isVisible()) return;
    const campo = tela.getByPlaceholder("E-mail");
    if ((await campo.inputValue({ timeout: 4_000 })) !== email) await campo.fill(email, { timeout: 4_000 });
    await tela.getByRole("button", { name: "Continuar", exact: true }).click({ timeout: 4_000 });
    await expect(page.getByTestId("campo-codigo")).toBeVisible({ timeout: 8_000 });
  }).toPass({ timeout: 45_000 });
}

test.describe("T2263 — E1311: a tela de entrada (ordem, foto, campo do código)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.use({ storageState: { cookies: [], origins: [] }, actionTimeout: 15_000, navigationTimeout: 30_000 });
  const criadas: string[] = [];
  test.afterAll(async () => {
    await apagarContas(criadas);
  });

  for (const w of [1440, 390]) {
    test(`${w} px: ordem do passo do e-mail, foto do acervo, campo único do código`, async ({ page }) => {
      const pedidas: string[] = [];
      page.on("request", (r) => pedidas.push(r.url()));
      await page.setViewportSize({ width: w, height: 1000 });
      await page.goto("/auth", { waitUntil: "load" });
      const tela = page.getByTestId("login-por-codigo");
      await expect(tela.getByPlaceholder("E-mail")).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(1_000); // os botões sociais só se desenham depois de saber se é o aplicativo

      // A ordem, de cima para baixo.
      const ordem: number[] = [await topo(page, page.getByRole("heading", { level: 1, name: "Entre ou crie sua conta" }))];
      const google = page.getByRole("button", { name: "Continuar com o Google" });
      const apple = page.getByTestId("login-apple");
      const nSociais = (await google.count()) + (await apple.count());
      if (await google.count()) ordem.push(await topo(page, google));
      if (await apple.count()) ordem.push(await topo(page, apple));
      if (nSociais > 0) ordem.push(await topo(page, page.getByTestId("divisor-ou")));
      else await expect(page.getByTestId("divisor-ou"), "sem botão social, sem \"ou\" órfão").toHaveCount(0);
      ordem.push(await topo(page, tela.getByPlaceholder("E-mail")));
      ordem.push(await topo(page, page.getByTestId("entrada-continuar")));
      ordem.push(await topo(page, page.getByTestId("nota-sem-senha")));
      ordem.push(await topo(page, page.getByText("Ao continuar, você aceita os")));
      for (let i = 1; i < ordem.length; i++) expect(ordem[i], `posição ${i} abaixo da ${i - 1}`).toBeGreaterThan(ordem[i - 1]);

      // A foto: a sala do acervo; no telemóvel em cartão, no computador na metade.
      expect(pedidas.some((u) => u.includes("auth-lateral")), "a foto da pessoa junto à janela saiu").toBe(false);
      const cartao = page.getByTestId("porta-foto-celular");
      if (w < 1024) {
        await expect(cartao).toBeVisible();
        await expect(cartao.locator("img")).toHaveAttribute("src", /banner-simulador/);
      } else {
        await expect(cartao).toBeHidden();
        await expect(page.locator('img[src*="banner-simulador"]').first()).toBeVisible();
      }

      // O passo do código: sem a foto no telemóvel, um campo real só.
      const email = `e1311-${w}-${novoSufixo()}@lab.vivanomads.test`;
      criadas.push(await criarConta({ email, nome: "Eva Entrada", role: "tenant" }, novaSenha()));
      await pedirCodigo(page, email);
      await expect(page.getByRole("heading", { level: 1, name: "Digite o código" })).toBeVisible();
      await expect(cartao).toHaveCount(0);
      const campo = page.getByTestId("campo-codigo");
      await expect(campo).toHaveAttribute("autocomplete", "one-time-code");
      await expect(page.getByRole("textbox", { name: `Código de ${TAMANHO_CODIGO} dígitos` })).toHaveCount(1);
      const caixas = page.getByTestId("caixas-codigo");
      await expect(caixas).toHaveAttribute("aria-hidden", "true");
      await expect(caixas.locator("span")).toHaveCount(TAMANHO_CODIGO);
      const cheio = "123456789".slice(0, TAMANHO_CODIGO);
      for (const colado of ["123 456", "123-456"]) {
        await campo.fill(colado);
        await expect(campo).toHaveValue(cheio);
        await expect(caixas).toHaveText(cheio);
      }
      await campo.press("End");
      await campo.press("Backspace");
      await expect(caixas.locator('span[data-cheia="1"]')).toHaveCount(TAMANHO_CODIGO - 1);
    });
  }
});
