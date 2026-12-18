import { test, expect, type Page } from "@playwright/test";

/*
  T2369 — E1383 (Daniel, 10/12): na entrada por código, a 499×760, o logo ficava em y≈100 e o título em y≈197 — o passo
  é curto e a coluna centrava na vertical. Como o mockup aprovado (MOCKUP-E1311-login-02-codigo-mobile), a família de
  entrada ancora em cima abaixo do lg: com folga, o logo fica a 56 px do topo em todas (código, senha, nova senha, pronto),
  e o vão do logo ao título do código é o do mockup (~65 px). Sem folga, nada muda: a página não fica mais alta que a
  janela (a prova do E1314, t2264, continua a valer).
  O envio do código é simulado (a resposta de /api/auth/codigo), para abrir o passo do código sem e-mail de verdade.
*/
const TOPO = 56;

async function abrir(page: Page, url: string, codigo = false) {
  await page.route("**/api/auth/codigo", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' }));
  await page.goto(url, { waitUntil: "networkidle" });
  // Com Supabase, /auth/reset sem link passa ~2 s em "a validar" (esqueleto, sem título) antes do estado final.
  await expect(page.locator("main h1:visible").first()).toBeVisible({ timeout: 15_000 });
  if (codigo) {
    await page.locator("#entrada-email").fill("voce@exemplo.com");
    await page.locator("form").first().evaluate((f) => (f as HTMLFormElement).requestSubmit());
    await expect(page.getByRole("heading", { name: "Digite o código" })).toBeVisible({ timeout: 15_000 });
  }
}

async function medidas(page: Page) {
  return page.evaluate(() => {
    const vis = (e: Element) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    // Asserção alterada (LG-1, 18/12): o nome acessível do logótipo é «Viva Nomads …», com espaço (antes, colado).
    const logo = [...document.querySelectorAll('main a[aria-label*="Viva Nomads"]')].filter(vis)[0]!.getBoundingClientRect();
    const h1 = [...document.querySelectorAll("main h1")].filter(vis)[0]!.getBoundingClientRect();
    return { logo: Math.round(logo.top), logoTitulo: Math.round(h1.top - logo.bottom), doc: document.documentElement.scrollHeight, lado: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
}

test.describe("T2369 — E1383: a família de entrada ancora em cima no telemóvel", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const [w, h] of [
    [390, 844],
    [499, 760],
  ] as const) {
    test(`${w}×${h} — o logo a ${TOPO} px do topo no código, na senha, na nova senha e no pronto`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await abrir(page, "/auth", true);
      const c = await medidas(page);
      expect(c.logo, "código: o logo").toBe(TOPO);
      expect(c.logoTitulo, "código: do logo ao título, como o mockup").toBeLessThanOrEqual(70);
      expect(c.doc, "código: sem rolar").toBeLessThanOrEqual(h);
      expect(c.lado).toBeLessThanOrEqual(1);
      await page.screenshot({ path: `tests/laboratorio/saida/t2369-codigo-${w}.png` });
      for (const url of ["/auth?senha=1", "/auth/pronto", "/auth/reset"]) {
        await abrir(page, url);
        const m = await medidas(page);
        expect(m.logo, `${url}: o logo`).toBe(TOPO);
        expect(m.lado, `${url}: sem rolagem lateral`).toBeLessThanOrEqual(1);
      }
    });
  }

  test("1280 — o computador fica como antes: o formulário da porta centrado ao lado da foto", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await abrir(page, "/auth", true);
    const col = await page.getByTestId("porta-formulario").evaluate((e) => getComputedStyle(e).justifyContent);
    expect(col).toBe("center");
    expect((await medidas(page)).lado).toBeLessThanOrEqual(1);
  });
});
