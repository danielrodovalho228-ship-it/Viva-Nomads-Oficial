import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { hasAccount } from "../fixtures/accounts";
import { NO_LABORATORIO, adm, apagarContas, criarAdmin, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2451 — Central da equipe, fatia 4b (mockup central-equipe-sequencia-completa, tela 14 "Os números da Viva", aprovado
  pelo Daniel em 12/12/2026) @central-f4b. "Só números reais: sem contas de teste e sem a actividade da equipe, como nos
  relatórios."
   1. A 390 px: a tela diz a frase; a conta nova da equipe não entra nas contas criadas da semana; a busca dela fica fora
      da contagem, e a linha do que ficou fora diz que a equipe também fica fora.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const ids: { equipe?: string; evento?: number } = {};

test.describe("T2451 — Central, fatia 4b: os números da Viva @central-f4b", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.skip(!hasAccount("admin"), "conta admin do laboratório não configurada");
  test.describe.configure({ timeout: 120_000 });

  test.beforeAll(async () => {
    ids.equipe = await criarAdmin(`equipe.t2451.${sufixo}@lab.vivanomads.test`, "Lia Números", senha);
    const { data, error } = await adm().from("eventos").insert({ tipo: "busca", sessao: `t2451-${sufixo}`, usuario_id: ids.equipe, trafego: "real" }).select("id").single();
    if (error) throw error;
    ids.evento = data.id as number;
  });
  test.afterAll(async () => {
    if (ids.evento) await adm().from("eventos").delete().eq("id", ids.evento);
    await apagarContas([ids.equipe]);
  });

  test("1. a 390 px: a frase; a conta e a busca da equipe ficam fora", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: authFile("admin"), viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto("/admin/funil?etapa=visita_conta#lista", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("numeros-contexto")).toHaveText("Só números reais: sem contas de teste e sem a actividade da equipe, como nos relatórios.", { timeout: 30_000 });
    await expect(page.getByTestId("funil-lista")).toBeVisible();
    await expect(page.getByTestId("funil-lista").locator(`a[href="/admin/usuarios?q=${ids.equipe}"]`)).toHaveCount(0);
    const fora = page.getByTestId("funil-fora-da-contagem");
    await expect(fora).toContainText("(suíte automática, contas de teste e da equipe).");
    expect(Number(await fora.getAttribute("data-fora"))).toBeGreaterThanOrEqual(1);
    await page.screenshot({ path: "tests/laboratorio/saida/t2451-numeros-390.png", fullPage: true });
    await ctx.close();
  });
});
