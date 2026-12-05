import { test } from "@playwright/test";
import { readFileSync } from "node:fs";

/* ENSAIO (nunca mergear) — ORDEM-DUET-1939: imprime no registo a captura atual da 07 /cidades/uberlandia e a base. */
function imprime(nome: string, b: Buffer) {
  const b64 = b.toString("base64");
  const k = 3000;
  for (let i = 0; i * k < b64.length; i++) console.log(`PNG|${nome}|${i}|${b64.slice(i * k, (i + 1) * k)}`);
  console.log(`PNGFIM|${nome}|${Math.ceil(b64.length / k)}`);
}

for (const largura of [390, 1280] as const) {
  test(`07 a ${largura}: captura e texto`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
    await page.goto("/cidades/uberlandia", { waitUntil: "networkidle" });
    await page.waitForTimeout(3000);
    const t = await page.locator("main").innerText();
    console.log(`TEXTO|${largura}|${t.replace(/\s+/g, " ").slice(0, 3000)}`);
    imprime(`atual-${largura}`, await page.screenshot({ animations: "disabled" }));
    imprime(`base-${largura}`, readFileSync(`tests/e2e/visual/t245-visual-regressao.spec.ts/07-cidade-uberlandia-${largura}.png`));
  });
}
