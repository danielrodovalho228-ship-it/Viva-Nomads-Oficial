import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { barraDoPapel, faixa, reporModoProprietario, trocarPapelPeloMenu } from "../fixtures/menu-unico";

/*
  t9623 — §44 regra 2 (fecho do menu, frente (a), PR 2) com a conta de teste do proprietário (tem os dois papéis): a
  ligação que nomeia o outro modo mostra a tela de confirmação; o modo só muda com "Mudar para …"; "Ficar como …" volta
  ao Início no modo em uso. O modo da conta é reposto no fim (afterEach), mesmo se o teste falhar.
*/

test.describe("t9623 — §44 regra 2: confirmação da ligação para o outro modo @E44", () => {
  test.use({ storageState: authFile("proprietario") });
  test.afterEach(async ({ page }) => {
    await reporModoProprietario(page);
  });

  test("como Morador, a ligação do dono pergunta; 'Ficar' volta ao Início e 'Mudar' abre a página no modo Proprietário", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
    await trocarPapelPeloMenu(page, "morador");
    await expect(barraDoPapel(page)).toHaveAttribute("data-papel", "morador", { timeout: 30_000 });

    // A ligação do dono: a confirmação, e o modo continua Morador.
    await page.goto("/dashboard/leads", { waitUntil: "domcontentloaded" });
    const tela = page.getByTestId("confirmar-ligacao");
    await expect(tela).toBeVisible({ timeout: 30_000 });
    await expect(tela).toHaveAttribute("data-alvo", "owner");
    await expect(tela.getByRole("heading")).toHaveText("Esta ligação é do modo Proprietário");
    await expect(barraDoPapel(page)).toHaveAttribute("data-papel", "morador");

    // "Ficar como Morador": Início, ainda Morador.
    await page.getByTestId("confirmar-ligacao-ficar").click();
    await expect(page).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
    await expect(barraDoPapel(page)).toHaveAttribute("data-papel", "morador");

    // De novo; agora "Mudar para Proprietário": a página abre e o modo é Proprietário (gravado: sobrevive à recarga).
    await page.goto("/dashboard/leads", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("confirmar-ligacao")).toBeVisible({ timeout: 30_000 });
    await page.getByTestId("confirmar-ligacao-mudar").click();
    await expect(page.getByTestId("confirmar-ligacao")).toHaveCount(0, { timeout: 30_000 });
    await expect(barraDoPapel(page)).toHaveAttribute("data-papel", "proprietario", { timeout: 30_000 });
    await expect(page).toHaveURL(/\/dashboard\/leads/);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(barraDoPapel(page)).toHaveAttribute("data-papel", "proprietario", { timeout: 30_000 });
    await expect(page.getByTestId("confirmar-ligacao")).toHaveCount(0);
  });

  test("como Proprietário, a ligação do morador também pergunta (sem trocar sozinha)", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(faixa(page)).toBeVisible({ timeout: 30_000 });
    await trocarPapelPeloMenu(page, "proprietario");
    await page.goto("/dashboard/favoritos", { waitUntil: "domcontentloaded" });
    const tela = page.getByTestId("confirmar-ligacao");
    await expect(tela).toBeVisible({ timeout: 30_000 });
    await expect(tela).toHaveAttribute("data-alvo", "tenant");
    await expect(barraDoPapel(page)).toHaveAttribute("data-papel", "proprietario");
    await expect(page.getByTestId("confirmar-ligacao-ficar")).toHaveText("Ficar como Proprietário");
  });
});
