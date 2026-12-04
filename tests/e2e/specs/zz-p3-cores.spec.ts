import { test, expect } from "@playwright/test";
/* Sonda Pista 3 (ORDEM-1864, PR 4355): o logótipo mantém exatamente as mesmas cores, no fundo claro (cabeçalho) e no escuro (rodapé). */
test.use({ storageState: { cookies: [], origins: [] } });
test("cores do logótipo a 1280 px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const cor = (onde: string, txt: string) => page.locator(onde).getByText(txt, { exact: true }).first().evaluate((e) => getComputedStyle(e).color);
  const r = { hViva: await cor("header", "Viva"), hNomads: await cor("header", "Nomads"), fViva: await cor("footer", "Viva"), fNomads: await cor("footer", "Nomads") };
  console.log("CORES", JSON.stringify(r));
  expect(r).toEqual({ hViva: "rgb(10, 79, 214)", hNomads: "rgb(53, 122, 14)", fViva: "rgb(255, 255, 255)", fNomads: "rgb(143, 214, 58)" });
});
