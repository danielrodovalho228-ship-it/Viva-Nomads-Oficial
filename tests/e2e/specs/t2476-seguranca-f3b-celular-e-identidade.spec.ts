import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { PERDI_CELULAR, RECUPERAR_ACESSO } from "../../../src/lib/seguranca/portas-dificeis";

/*
  T2476 — Segurança F3b: Perdi o celular e Recuperar o acesso (cura #4722: sem prometer documento e selfie).
  Sem entrar, a Central de ajuda (tema Segurança e conta) responde às duas perguntas, e a de recuperar leva ao Fale com
  a Viva. Com a conta aberta, Conta › Segurança mostra "Se algo der errado", com os mesmos passos.
  Unitários: src/lib/seguranca/portas-dificeis.test.ts.
*/
test.describe("T2476 — Segurança F3b: as portas difíceis", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  test("sem entrar: a Central de ajuda responde Perdi o celular e Perdi o acesso ao e-mail", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    await page.goto("/ajuda/seguranca");
    const perguntas = page.getByTestId("ajuda-perguntas");
    await perguntas.getByRole("button", { name: PERDI_CELULAR.pergunta }).click();
    await expect(perguntas).toContainText(PERDI_CELULAR.passos[0]);
    await expect(perguntas).toContainText('"Fechar as outras sessões"');
    await perguntas.getByRole("button", { name: RECUPERAR_ACESSO.pergunta }).click();
    await expect(perguntas).toContainText("mesmo sem entrar");
    await expect(page.getByTestId("faq-link-recuperar-acesso")).toHaveAttribute("href", "/ajuda/fale-com-a-viva?novo=1");
    // Junção F3b + F3c (cura do lab-critico do #4714): a pergunta tem dois links, cada um com o seu testid.
    await expect(page.getByTestId("faq-link-recuperar-acesso-2")).toHaveAttribute("href", "/seguranca/codigo");
    await ctx.close();
  });

  test("com a conta: Conta › Segurança mostra Se algo der errado", async ({ browser }) => {
    const senha = novaSenha();
    const email = `portas.t2476.${novoSufixo()}@lab.vivanomads.test`;
    const id = await criarConta({ email, nome: "Paula Portas", role: "tenant" }, senha);
    try {
      const page = await entrar(browser, email, senha);
      await page.goto("/dashboard/conta/seguranca", { waitUntil: "domcontentloaded" });
      const celular = page.getByTestId("porta-perdi-celular");
      await expect(celular).toBeVisible({ timeout: 20_000 });
      await expect(celular.getByRole("listitem")).toHaveCount(PERDI_CELULAR.passos.length);
      const recuperar = page.getByTestId("porta-recuperar-acesso");
      await expect(recuperar.getByRole("listitem")).toHaveCount(RECUPERAR_ACESSO.passos.length);
      // Cura #4722: a verificação com documento e selfie ainda não existe; o texto não a promete.
      await expect(recuperar).toContainText("nem sempre é possível");
      await expect(recuperar).not.toContainText(/selfie|documento/);
      await expect(celular).not.toContainText(/mudanças de dinheiro|paradas/);
      await expect(page.getByTestId("porta-fale")).toHaveAttribute("href", "/ajuda/fale-com-a-viva?novo=1");
      await page.context().close();
    } finally {
      await apagarContas([id]);
    }
  });
});
