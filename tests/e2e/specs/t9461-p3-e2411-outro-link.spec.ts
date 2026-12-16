import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/**
 * Pista 3 — mordida do #4600 (E2411, aviso do link antigo). O cartão REAL "Exportar para outro site", de ponta a ponta:
 *   antes de confirmar, o aviso à vista; depois de gerar, a mensagem anunciada (role=status) diz que o antigo parou,
 *   a confirmação fecha, o campo mostra o link NOVO, o antigo responde 404 e o novo 200.
 */
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t9461.${sufixo}@lab.vivanomads.test`, nome: "Olga Outro Link", role: "owner" as const };
const ids: { dono?: string; imovel?: string } = {};

test.describe("T9461 — E2411: gerar outro link avisa que o antigo parou @criticos", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Studio do outro link ${sufixo}`, { ativo: true, preco: 2600 });
  });
  test.afterAll(async () => {
    if (NO_LABORATORIO) await apagarContas([ids.dono]);
  });

  for (const largura of [390, 1280]) {
    test(`${largura} px: aviso antes, mensagem depois, link novo no campo e o antigo morto`, async ({ browser }) => {
      test.setTimeout(150_000);
      const d = await entrar(browser, dono.email, senha);
      await d.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await d.goto(`/dashboard/imoveis/${ids.imovel}/editar#calendario`, { waitUntil: "domcontentloaded" });
      const campo = d.getByTestId("exportar-calendario-link");
      await expect(campo).toHaveValue(new RegExp(`/api/calendario/${ids.imovel}/[0-9a-f]{32}\\.ics$`), { timeout: 30_000 });
      const antigo = new URL(await campo.inputValue()).pathname;
      expect((await d.request.get(antigo)).status()).toBe(200);

      await d.getByTestId("exportar-calendario-outro").click();
      const grupo = d.getByRole("group", { name: "Gerar outro link" });
      const avisoAntes = grupo.getByText(/O link antigo deixa de funcionar/);
      await expect(avisoAntes).toBeVisible();
      // À vista de facto (não só para o leitor de ecrã): uma linha de texto inteira, não 1 px recortado.
      const caixa = await avisoAntes.boundingBox();
      expect(caixa && caixa.height >= 12 && caixa.width >= 100, `o aviso ocupa ${JSON.stringify(caixa)}`).toBe(true);
      await expect(d.getByTestId("exportar-calendario-outro-aviso")).toHaveCount(0);

      await d.getByTestId("exportar-calendario-outro-confirmar").click();
      const aviso = d.getByRole("status").filter({ hasText: /O link antigo deixou de funcionar/ });
      await expect(aviso).toBeVisible({ timeout: 20_000 });
      await expect(aviso).toHaveText("Link novo gerado. O link antigo deixou de funcionar: cole o novo no Airbnb, no Booking ou no Vrbo.");
      await expect(grupo).toHaveCount(0);
      await expect(d.getByTestId("exportar-calendario-outro")).toBeVisible();

      await expect(campo).not.toHaveValue(new RegExp(`${antigo}$`));
      const novo = new URL(await campo.inputValue()).pathname;
      expect(novo).toMatch(new RegExp(`/api/calendario/${ids.imovel}/[0-9a-f]{32}\\.ics$`));
      expect((await d.request.get(novo)).status()).toBe(200);
      expect((await d.request.get(antigo)).status(), "o link antigo deixou de funcionar de facto").toBe(404);
      await d.context().close();
    });
  }
});
