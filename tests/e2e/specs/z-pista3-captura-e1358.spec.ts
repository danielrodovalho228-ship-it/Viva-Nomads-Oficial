import { test, expect } from "@playwright/test";
// Pista 3 (ensaio, não vai para a main): capturas da /buscar para a matriz de conformidade, impressas no log em base64.
for (const [w, h] of [[390, 900], [1280, 1000]] as const) {
  test(`captura /buscar ${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/buscar", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("card-resultado").first()).toBeVisible({ timeout: 20_000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);
    for (const [nome, buf] of [["pagina", await page.screenshot({ type: "jpeg", quality: 55 })], ["cartao1", await page.getByTestId("cartao-imovel").first().screenshot({ type: "jpeg", quality: 70 })]] as const) {
      const b64 = buf.toString("base64");
      for (let i = 0; i < b64.length; i += 8000) console.log(`P3IMG|${nome}-${w}|${i / 8000}|${b64.slice(i, i + 8000)}`);
      console.log(`P3IMG|${nome}-${w}|FIM`);
    }
  });
}
