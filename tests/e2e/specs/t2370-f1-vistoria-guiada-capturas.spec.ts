import { test, expect } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { PASTA_CAPTURAS, capturasDoPrototipo } from "../../../src/lib/prototipos/vistoria-guiada/fixtures";

/*
  t2370 — F1 (vistoria guiada): as capturas de referência do protótipo das 8 telas, a 390×844 e a 1280×900 (as larguras
  das 16 capturas aprovadas pelo Daniel em 10/12, refeitas no repositório com as 5 correcções do coordenador). São a
  referência que o Code 4 usa para construir a F1 (trava de fidelidade, 0,5%; t2371). Com cada imagem, o texto visível
  da página (.txt), que a t2371 compara exato.
  A rota só existe fora da produção (404 em produção). Página inteira, deslogada, sem animações.
  Só escreve a pedido (Pista 3): numa corrida normal salta, para a t2371 comparar com as capturas do repositório e não
  com as que acabaram de ser gravadas no mesmo runner.
  Regerar: GERAR_CAPTURAS_F1=1 TESTES_BASE_URL=… npx playwright test tests/e2e/specs/t2370-f1-vistoria-guiada-capturas.spec.ts --project=chromium --trace off
*/
test.use({ storageState: { cookies: [], origins: [] } });
test.skip(process.env.GERAR_CAPTURAS_F1 !== "1", "só regera com GERAR_CAPTURAS_F1=1 (a t2371 compara com as capturas do repositório)");

test.beforeAll(() => mkdirSync(PASTA_CAPTURAS, { recursive: true }));

for (const c of capturasDoPrototipo()) {
  test(`t2370: ${c.arquivo}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-10T12:00:00-03:00"));
    await page.setViewportSize({ width: c.largura, height: c.altura });
    await page.goto(c.rota);
    await expect(page.getByTestId("vg-conteudo")).toHaveAttribute("data-tela", String(c.n));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
    // O indicador do modo de desenvolvimento do Next não entra na captura.
    await page.addStyleTag({ content: "nextjs-portal{display:none !important}" });
    await page.screenshot({ path: `${PASTA_CAPTURAS}/${c.arquivo}`, fullPage: true, animations: "disabled" });
    writeFileSync(`${PASTA_CAPTURAS}/${c.arquivo.replace(/\.png$/, ".txt")}`, await page.locator("body").innerText());
  });
}
