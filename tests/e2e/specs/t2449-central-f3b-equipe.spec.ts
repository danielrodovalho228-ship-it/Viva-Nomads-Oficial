import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { hasAccount } from "../fixtures/accounts";
import { NO_LABORATORIO, adm } from "../fixtures/laboratorio";

/*
  T2449 — Central da equipe, fatia 3b (mockup central-equipe-sequencia-completa, "Pessoas da equipe e permissões",
  aprovado pelo Daniel em 12/12/2026) @central-f3b. "Quem entra na Central, e o que cada pessoa pode fazer nela."
   1. A 390 px, pelo Início: a entrada leva à tela; a tela diz o contexto e a nota, lista exatamente quem é admin (sem
      conta apagada), com o papel e o que ele pode; não mostra e-mail; não tem botão nem formulário (só lê).
  O menu do observador com a tela está no T604.
*/
type Perfil = { id: string; full_name: string | null; qa_admin: boolean | null; email: string | null };

test.describe("T2449 — Central, fatia 3b: pessoas da equipe @central-f3b", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.skip(!hasAccount("admin"), "conta admin do laboratório não configurada");
  test.describe.configure({ timeout: 120_000 });

  test("1. a 390 px: do Início à tela; quem é admin, com o papel; sem e-mail; sem botão", async ({ browser }) => {
    const { data } = await adm().from("profiles").select("id, full_name, qa_admin, email").eq("role", "admin").is("anonymized_at", null);
    const equipe = (data ?? []) as Perfil[];
    expect(equipe.length).toBeGreaterThan(0);
    const ctx = await browser.newContext({ storageState: authFile("admin"), viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    const entrada = page.getByTestId("central-entrada-equipe");
    await expect(entrada).toContainText("Pessoas da equipe e permissões", { timeout: 30_000 });
    await entrada.click();
    await expect(page).toHaveURL(/\/admin\/equipe$/);
    const tela = page.getByTestId("central-equipe");
    await expect(page.getByTestId("equipe-contexto")).toHaveText("Quem entra na Central, e o que cada pessoa pode fazer nela.", { timeout: 30_000 });
    await expect(page.getByTestId("equipe-nota")).toHaveText("Esta lista só mostra. Dar ou tirar acesso não se faz aqui.");
    await expect(tela.getByTestId("equipe-linha")).toHaveCount(equipe.length);
    for (const p of equipe) {
      const linha = tela.locator(`[data-testid="equipe-linha"][data-perfil-id="${p.id}"]`);
      await expect(linha.getByTestId("equipe-papel")).toHaveText(p.qa_admin ? "Observador" : "Admin");
      await expect(linha.getByTestId("equipe-pode")).toHaveText(p.qa_admin ? "Vê as filas e a saúde. Não decide nada." : "Tudo, incluindo permissões e dinheiro.");
      if (p.email) await expect(tela).not.toContainText(p.email);
    }
    await expect(tela.locator("button, form, input, textarea, select")).toHaveCount(0);
    await page.screenshot({ path: "tests/laboratorio/saida/t2449-central-equipe-390.png", fullPage: true });
    await ctx.close();
  });
});
