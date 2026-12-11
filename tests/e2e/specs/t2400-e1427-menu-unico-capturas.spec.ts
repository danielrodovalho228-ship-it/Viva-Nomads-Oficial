import { test, expect } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { PASTA_CAPTURAS, capturasDoPrototipo } from "../../../src/lib/prototipos/menu-unico/fixtures";

/*
  t2400 — E1427 (menu único): as capturas de referência do protótipo, 5 pessoas × menu fechado/aberto, a 390×844 e a
  1280×900 (20). São a referência da construção da casca (1.º item de 16/12): a trava de fidelidade de 0,5% (t2401)
  compara com elas. Com cada imagem, o texto visível da página (.txt), que a t2401 compara exato.
  Só escreve a pedido (no workflow das linhas de base, no ambiente do laboratório): numa corrida normal salta, para a
  t2401 comparar com as capturas do repositório e não com as que acabaram de ser gravadas no mesmo runner.
  Regerar: GERAR_CAPTURAS_E1427=1 TESTES_BASE_URL=… npx playwright test tests/e2e/specs/t2400-e1427-menu-unico-capturas.spec.ts --project=chromium --trace off
*/
test.use({ storageState: { cookies: [], origins: [] } });
test.skip(process.env.GERAR_CAPTURAS_E1427 !== "1", "só regera com GERAR_CAPTURAS_E1427=1 (a t2401 compara com as capturas do repositório)");

test.beforeAll(() => mkdirSync(PASTA_CAPTURAS, { recursive: true }));

for (const c of capturasDoPrototipo()) {
  test(`t2400: ${c.arquivo}`, async ({ page }) => {
    await page.setViewportSize({ width: c.largura, height: c.altura });
    await page.goto(c.rota);
    await expect(page.getByTestId("mu-casca")).toBeVisible();
    if (c.estado === "aberto") await expect(page.getByTestId("mu-painel")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    // O indicador do modo de desenvolvimento do Next não entra na captura.
    await page.addStyleTag({ content: "nextjs-portal{display:none !important}" });
    await page.screenshot({ path: `${PASTA_CAPTURAS}/${c.arquivo}`, animations: "disabled" });
    writeFileSync(`${PASTA_CAPTURAS}/${c.arquivo.replace(/\.png$/, ".txt")}`, await page.locator("body").innerText());
  });
}
