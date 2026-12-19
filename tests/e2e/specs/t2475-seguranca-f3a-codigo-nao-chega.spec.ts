import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, liberarLimiteCodigo, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2475 — Segurança F3a: o código que não chega. No passo do código, "O código não chegou?" (na linha de "Usar outro
  e-mail") abre, só por toque, o que fazer: o spam, o e-mail certo, pedir outro, a senha e o caminho para a Viva.
  O bloqueio temporário dito com o tempo é provado nos testes de unidade (codigo-nao-chega.test.ts): o limitador é
  o que já existe e o laboratório o libera entre as specs.
*/
test.describe("T2475 — Segurança F3a: o código que não chega", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.use({ storageState: { cookies: [], origins: [] }, actionTimeout: 15_000, navigationTimeout: 30_000 });
  const criadas: string[] = [];
  test.afterAll(async () => {
    await apagarContas(criadas);
  });

  test("O código não chegou?: fechado de início; aberto, os quatro passos e o Fale com a Viva", async ({ page }) => {
    const email = `f3a-${novoSufixo()}@lab.vivanomads.test`;
    criadas.push(await criarConta({ email, nome: "Nina Chega", role: "tenant" }, novaSenha()));
    await liberarLimiteCodigo();
    await page.goto("/auth");
    const tela = page.getByTestId("login-por-codigo");
    await expect(async () => {
      if (await page.getByTestId("campo-codigo").isVisible()) return;
      const campo = tela.getByPlaceholder("E-mail");
      if ((await campo.inputValue({ timeout: 4_000 })) !== email) await campo.fill(email, { timeout: 4_000 });
      await tela.getByRole("button", { name: "Continuar", exact: true }).click({ timeout: 4_000 });
      await expect(page.getByTestId("campo-codigo")).toBeVisible({ timeout: 8_000 });
    }).toPass({ timeout: 45_000 });

    const abrir = page.getByTestId("codigo-nao-chega-abrir");
    await expect(abrir).toHaveText("O código não chegou?");
    await expect(abrir).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByTestId("codigo-nao-chega")).toHaveCount(0);

    await abrir.click();
    await expect(abrir).toHaveAttribute("aria-expanded", "true");
    const bloco = page.getByTestId("codigo-nao-chega");
    await expect(bloco.getByRole("listitem")).toHaveCount(5);
    await expect(bloco).toContainText("spam");
    await expect(bloco).toContainText(`Confira se ${email} está certo.`);
    await expect(bloco).toContainText('toque em "Reenviar código". Só vale o último código.');
    await expect(bloco).toContainText('use "Entrar com senha"');
    await expect(page.getByTestId("codigo-nao-chega-fale")).toHaveAttribute("href", "/ajuda/fale-com-a-viva");

    // Fecha de novo pelo mesmo toque.
    await abrir.click();
    await expect(page.getByTestId("codigo-nao-chega")).toHaveCount(0);
  });
});
