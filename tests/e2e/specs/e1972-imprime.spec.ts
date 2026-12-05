import { test } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";
/* ENSAIO (nunca mergear) — ORDEM-DUET-1972: a 12 /para-proprietarios no 4402, captura atual e base. */
function imprime(nome: string, b: Buffer) {
  const b64 = b.toString("base64"); const k = 3000;
  for (let i = 0; i * k < b64.length; i++) console.log(`PNG|${nome}|${i}|${b64.slice(i * k, (i + 1) * k)}`);
  console.log(`PNGFIM|${nome}|${Math.ceil(b64.length / k)}`);
}
for (const largura of [390, 1280] as const) {
  test(`12 a ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    await page.goto("/para-proprietarios", { waitUntil: "networkidle" });
    await page.waitForTimeout(3000);
    imprime(`atual-${largura}`, await page.screenshot({ animations: "disabled" }));
    const b = `tests/e2e/visual/t245-visual-regressao.spec.ts/12-para-proprietarios-${largura}.png`;
    if (existsSync(b)) imprime(`base-${largura}`, readFileSync(b));
  });
}
