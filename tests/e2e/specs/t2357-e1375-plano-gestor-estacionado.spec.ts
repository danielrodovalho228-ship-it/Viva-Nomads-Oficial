import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { NO_LABORATORIO, adm } from "../fixtures/laboratorio";
import { GESTOR_ESTACIONADO, MOTIVO_GESTOR_ESTACIONADO, PRECOS_SUSPENSA } from "../fixtures/precos";

/*
  T2357 — E1375 (ORDEM-DUET-2205): o plano gestor estacionado atrás de NEXT_PUBLIC_PLANO_GESTOR_PUBLICO (desligada sem a variável),
  e a linha das carteiras como sensor de procura (2202). Com a flag desligada:
    1) /plano-gestor leva a /para-proprietarios (nunca 404, nunca a home);
    2) a rota do formulário (/api/plano-gestor) recusa o envio (404, apontando o canal geral);
    3) /precos (se estiver visível) não tem o botão do formulário; a linha das carteiras fica;
    4) o link das carteiras (/ajuda/fale-com-a-viva?categoria=carteira) abre o chamado novo já em "Carteira de 20 imóveis ou
       mais", com a mensagem pronta; enviado, o chamado fica registado na categoria "carteira" — é essa a contagem do sensor.
  390 e 1280.
*/
test.describe("T2357 — E1375: plano gestor estacionado e o sensor das carteiras", () => {
  test.skip(!GESTOR_ESTACIONADO, MOTIVO_GESTOR_ESTACIONADO.replace("estacionado", "ligado nesta prévia — esta spec prova o estado desligado"));

  for (const w of [1280, 390] as const) {
    test(`a ${w} px: /plano-gestor vai a /para-proprietarios; a rota recusa; /precos sem o formulário`, async ({ page, request }) => {
      await page.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      const r = await page.goto("/plano-gestor", { waitUntil: "domcontentloaded" });
      expect(r?.status(), "nunca 404").toBeLessThan(400);
      await expect(page).toHaveURL(/\/para-proprietarios(\?|#|$)/);
      await page.goto("/plano-gestor/qualquer", { waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(/\/para-proprietarios(\?|#|$)/);

      const envio = await request.post("/api/plano-gestor", { data: { nome: "Ana Gestora", email: "ana.t2357@lab.vivanomads.test", imoveis: 25 } });
      expect(envio.status()).toBe(404);
      expect((await envio.json()).error).toContain("/ajuda/fale-com-a-viva");

      if (!PRECOS_SUSPENSA) {
        await page.goto("/precos", { waitUntil: "domcontentloaded" });
        await expect(page.getByTestId("carteiras-secao")).toBeVisible();
        await expect(page.getByTestId("plano-gestor-botao")).toHaveCount(0);
      }
    });
  }

  test.describe("o sensor (chamado 'carteira' do canal geral)", () => {
    test.use({ storageState: authFile("inquilino") });
    test.skip(!NO_LABORATORIO, "Abre chamados de verdade: só no laboratório (banco local).");

    for (const w of [1280, 390] as const) {
      test(`a ${w} px: o link das carteiras abre o chamado já na categoria, com a mensagem pronta, e o registo é 'carteira'`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
        await page.goto("/ajuda/fale-com-a-viva?categoria=carteira", { waitUntil: "networkidle" });
        const form = page.locator("#abrir-chamado");
        const assunto = form.getByLabel("Assunto");
        await expect(assunto).toHaveValue("carteira", { timeout: 20_000 });
        await expect(assunto.locator("option:checked")).toHaveText("Carteira de 20 imóveis ou mais");
        const mensagem = form.getByLabel("O que aconteceu?");
        await expect(mensagem).toHaveValue("Tenho uma carteira de 20 imóveis ou mais (ou uma administradora) e quero falar com a Viva.");
        await form.getByRole("button", { name: "Enviar chamado" }).click();
        await expect(page).toHaveURL(/\/ajuda\/fale-com-a-viva\?chamado=VN-\d+/, { timeout: 20_000 });
        const numero = new URL(page.url()).searchParams.get("chamado")!;
        const { data, error } = await adm().from("chamados").select("categoria").eq("numero_publico", numero).single();
        if (error) throw error;
        expect(data.categoria, "o sensor conta os chamados desta categoria").toBe("carteira");

        // Sem o link, a categoria não aparece na lista (só quem chega pelas carteiras).
        await page.goto("/ajuda/fale-com-a-viva?novo=1", { waitUntil: "networkidle" });
        await expect(page.locator("#abrir-chamado").getByLabel("Assunto").locator('option[value="carteira"]')).toHaveCount(0);
      });
    }
  });
});
