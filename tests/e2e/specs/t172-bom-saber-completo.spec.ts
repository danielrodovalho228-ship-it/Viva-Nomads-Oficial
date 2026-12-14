import { test, expect } from "@playwright/test";
import { abrirAbreFecha } from "../fixtures/abre-fecha";
import { achadosNoTexto } from "../../../src/lib/varredura-texto";

/*
  T172 — "Bom saber" completo (prompt 4, 17/10). Lê as 3 linhas em 3 anúncios, a 390 e 1280 px:
  Cancelamento sem "aluguel" e com o que já é regra da plataforma; Segurança com as proteções da Viva
  e as declarações do anunciante (nunca "Não informado"); nenhuma palavra proibida dentro das gavetas
  (o t118 não as abre). No ube-005 a internet aparece só como "Internet fibra".
  Asserções alteradas (E1351): as "gavetas" deixaram de ser janelas; cada linha está aberta na página com todo o
  detalhe, sem toque. O resumo curto saiu (o detalhe completo diz o mesmo): "Antes do contrato assinado, nada é cobrado"
  dá lugar a "Antes da assinatura, nada é cobrado."; os textos lêem-se na própria linha, não numa janela.
*/
const ANUNCIOS = ["ube-001", "ube-005", "ube-008"];

for (const largura of [390, 1280]) {
  test.describe(`T172 — Bom saber a ${largura}px @chave-build`, () => {
    test.use({ viewport: { width: largura, height: 900 }, storageState: { cookies: [], origins: [] } });

    for (const id of ANUNCIOS) {
      test(`${id}: as 3 linhas abertas com texto certo e sem palavra proibida`, async ({ page }) => {
        await page.goto(`/imoveis/${id}`, { waitUntil: "domcontentloaded" });
        await expect(page.getByTestId("bom-saber")).toBeVisible({ timeout: 20_000 });
        await expect(page.getByTestId("bom-saber-cancelamento")).toContainText("Antes da assinatura, nada é cobrado.");
        await expect(page.getByTestId("bom-saber-seguranca")).not.toContainText("Não informado");

        // Asserções alteradas (E1454 fatia 1 e 2, 12/12): as regras saíram do Bom saber (vivem só em "Regras da estadia");
        // cada tema começa fechado na frase-resumo e o texto lê-se depois de o abrir (ali mesmo, sem janela).
        for (const chave of ["cancelamento", "seguranca"]) {
          const janela = page.getByTestId(`bom-saber-${chave}`);
          await expect(janela).toBeVisible();
          await abrirAbreFecha(page.getByTestId(`bom-saber-${chave}-botao`));
          const texto = await janela.innerText();
          expect(achadosNoTexto(texto, { termos: true, vocabulario: true }), `${id} · ${chave}`).toEqual([]);
          if (chave === "cancelamento") {
            await expect(janela).toContainText("Antes da assinatura, nada é cobrado.");
            await expect(janela).toContainText("vistoria de saída");
            await expect(janela).toContainText("nunca retém o valor mensal");
          }
          if (chave === "seguranca") {
            await expect(janela).toContainText("nunca são trocados");
            await expect(janela).toContainText("chat da Viva");
            // E532: o declarado (câmeras, acesso) mora no bloco Privacidade; a janela aponta para ele.
            await expect(janela).toContainText("veja o bloco Privacidade");
            await expect(janela).not.toContainText("Sem câmeras no interior");
            await expect(janela).not.toContainText("Não informado");
          }
        }
        await expect(page.getByRole("dialog")).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
      });
    }

    test("ube-005: internet só como \"Internet fibra\"", async ({ page }) => {
      await page.goto("/imoveis/ube-005", { waitUntil: "domcontentloaded" });
      await expect(page.locator("main")).toContainText("Internet fibra", { timeout: 20_000 });
      await expect(page.locator("main")).not.toContainText("Internet boa");
    });
  });
}
