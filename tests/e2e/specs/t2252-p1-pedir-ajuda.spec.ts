import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";

/*
  T2252 — P1 (PR 4319): "Pedir ajuda para publicar" de /para-proprietarios leva ao Passo 1 do cadastro com o formulário
  "Publicamos para você" aberto e à vista (a tela rola até ele), sem as telas de qualificação. Sem o sinal ajuda=1, o
  formulário segue fechado. Fecho da Pista 3 (fugas B3 fecha depois de montar, B4 sem rolagem, B5 caixa escondida,
  B6 botão de volta ao cadastro solto). 390 px, logado com um dono de teste.
*/
test.describe("T2252 — P1: pedir ajuda abre o formulário no Passo 1", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (contas de teste).");
  test.describe.configure({ mode: "serial" });
  test.setTimeout(120_000);
  const senha = novaSenha();
  const dono = { email: `p1.ajuda.${novoSufixo()}@lab.vivanomads.test`, id: "" };

  test.beforeAll(async () => {
    dono.id = await criarConta({ email: dono.email, nome: "Dona Pede Ajuda", role: "owner" }, senha);
  });
  test.afterAll(async () => {
    await apagarContas([dono.id]);
  });

  test("o botão de /para-proprietarios abre o Passo 1 com o formulário aberto, à vista e que fica aberto", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    try {
      await page.goto("/para-proprietarios", { waitUntil: "domcontentloaded" });
      await page.getByTestId("proprietarios-pedir-ajuda").click();
      await expect(page).toHaveURL(/\/dashboard\/imoveis\/novo\?etapa=tipo&ajuda=1$/, { timeout: 30_000 });
      await noPasso(page, "tipo", 30_000);
      // E1328 (etapa D, Passo 1, W-1): o formulário mora no grupo "Pedir ajuda para publicar", que já vem aberto.
      const grupo = page.getByTestId("v2-conteudo").getByTestId("v2-grupo-ajuda");
      await expect(grupo).toHaveAttribute("open", "", { timeout: 20_000 });
      const caixa = grupo.getByTestId("ajuda-publicar");
      await expect(caixa).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId("ajuda-publicar-texto")).toBeVisible();
      await expect(caixa).toBeInViewport({ ratio: 0.3 });
      await page.waitForTimeout(1_500);
      await expect(caixa, "continua aberto depois de a tela assentar").toBeVisible();
    } finally {
      await page.context().close();
    }
  });

  test("sem ajuda=1 o Passo 1 abre com o formulário fechado", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    try {
      await page.goto("/dashboard/imoveis/novo?etapa=tipo", { waitUntil: "domcontentloaded" });
      await noPasso(page, "tipo", 30_000);
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 1): W-1, o botão "ajuda-publicar-abrir" deu lugar ao grupo fechado
      // "Pedir ajuda para publicar"; o formulário vive dentro do <details> (já montado, mas escondido): "fechado" é o
      // grupo sem `open` e o formulário fora da vista (antes, ausente do DOM).
      const grupo = page.getByTestId("v2-conteudo").getByTestId("v2-grupo-ajuda");
      await expect(grupo.locator(":scope > summary")).toHaveText("Pedir ajuda para publicar", { timeout: 20_000 });
      await expect(grupo).not.toHaveAttribute("open", /.*/);
      await expect(page.getByTestId("ajuda-publicar")).toBeHidden();
    } finally {
      await page.context().close();
    }
  });
});
