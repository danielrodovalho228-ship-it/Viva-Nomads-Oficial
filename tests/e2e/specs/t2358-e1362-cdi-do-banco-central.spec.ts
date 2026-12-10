import { test, expect } from "@playwright/test";
import { authFile } from "../fixtures/auth";

/*
  T2358 — E1362 (perna do CDI, ORDEM-DUET-2212): o simulador mostra o CDI, o IPCA e o IGP-M do Banco Central, cada um com
  a data da série e a fonte, e o CDI só entra na conta pelo clique "Usar o CDI". Se o Banco Central não responder ao servidor,
  a tela diz que o índice não está disponível e não mostra taxa nenhuma; a página nunca quebra.
  A leitura, a degradação e a memória são provadas pela trava src/lib/indices/e1362-indices-bcb.test.ts (rota real, fetch
  trocado); aqui é a tela, com a resposta que o Banco Central der na hora.
*/
test.describe("T2358 — E1362: CDI do Banco Central no simulador", () => {
  test.use({ storageState: authFile("proprietario") });

  test("cada índice aparece com a data e a fonte; 'Usar o CDI' leva o valor para a comparação", async ({ page }) => {
    await page.goto("/dashboard/simulador", { waitUntil: "domcontentloaded" });
    const painel = page.getByTestId("indices-referencia");
    await expect(painel).toBeVisible({ timeout: 20_000 });

    const cdi = page.getByTestId("indice-cdi");
    if ((await cdi.count()) === 0) {
      // Banco Central fora do ar para o servidor: nada de taxa inventada, e o campo segue à mão.
      await expect(page.getByTestId("indices-indisponivel")).toBeVisible();
      await expect(page.getByTestId("usar-cdi")).toHaveCount(0);
      await expect(painel).not.toContainText(/CDI: \d/);
      return;
    }

    await expect(cdi).toHaveText(/^CDI: \d+,\d+% ao ano — dado de \d{2}\/\d{2}\/\d{4} \(Banco Central do Brasil \(SGS\), série 4389\)/);
    for (const chave of ["ipca", "igpm"]) {
      const linha = page.getByTestId(`indice-${chave}`);
      if ((await linha.count()) > 0) await expect(linha).toHaveText(/% em 12 meses — referência \d{2}\/\d{4} \(Banco Central do Brasil \(SGS\), série \d+/);
    }

    const [, valor, data] = /^CDI: (\d+,\d+)% ao ano — dado de (\d{2}\/\d{2}\/\d{4})/.exec((await cdi.textContent()) ?? "")!;
    await page.getByTestId("usar-cdi").click();
    await expect(page.getByTestId("roi-rendimento")).toHaveValue(String(Number(valor.replace(",", "."))));
    await expect(page.getByTestId("roi-aplicacao")).toContainText(`Contra o CDI de ${data} (${valor}% ao ano, Banco Central)`);

    // Digitar à mão tira a marca do CDI: a linha volta a ser "aplicação a X% ao ano".
    await page.getByTestId("roi-rendimento").fill("9");
    await expect(page.getByTestId("roi-aplicacao")).toContainText("Contra a aplicação a 9,0% ao ano");
  });
});
