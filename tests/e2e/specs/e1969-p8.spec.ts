import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

/* ENSAIO (nunca mergear) — ORDEM-DUET-1969: a captura do Passo 8 com pendências, renderizada aqui, e a aprovada. */
function imprime(nome: string, b: Buffer) {
  const b64 = b.toString("base64");
  const k = 3000;
  for (let i = 0; i * k < b64.length; i++) console.log(`PNG|${nome}|${i}|${b64.slice(i * k, (i + 1) * k)}`);
  console.log(`PNGFIM|${nome}|${Math.ceil(b64.length / k)}`);
}
test.use({ storageState: { cookies: [], origins: [] } });
for (const [largura, altura] of [[390, 844], [1440, 900]] as const) {
  test(`p8 pendencias ${largura}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-04T12:00:00-03:00"));
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto("/laboratorio/prototipos/cadastro/8?estado=pendencias");
    await expect(page.getByTestId("v2-moldura")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => [...document.images].every((i) => i.complete));
    await page.addStyleTag({ content: '[data-testid="v2-rodape"]{position:absolute !important} nextjs-portal{display:none !important}' });
    imprime(`atual-${largura}`, await page.screenshot({ fullPage: true, animations: "disabled" }));
    imprime(`aprovada-${largura}`, readFileSync(`docs/capturas/e1328-cadastro-v2/passo-08-pendencias-${largura}.png`));
    // controlo: uma captura que o PR declara idêntica (Passo 7 com pendências)
    await page.goto("/laboratorio/prototipos/cadastro/7?estado=pendencias");
    await expect(page.getByTestId("v2-moldura")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => [...document.images].every((i) => i.complete));
    await page.addStyleTag({ content: '[data-testid="v2-rodape"]{position:absolute !important} nextjs-portal{display:none !important}' });
    imprime(`p7atual-${largura}`, await page.screenshot({ fullPage: true, animations: "disabled" }));
    imprime(`p7aprovada-${largura}`, readFileSync(`docs/capturas/e1328-cadastro-v2/passo-07-pendencias-${largura}.png`));
  });
}
