import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, liberarLimiteCodigo, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/* ENSAIO (nunca mergear) — ORDEM-DUET-1840: capturas à ALTURA REAL (só a janela, sem fullPage) do E1314, impressas no registo. */

const out = (k: string, v: unknown) => console.log(`V1|${k}|${JSON.stringify(v)}`);
async function foto(page: Page, nome: string) {
  const buf = await page.screenshot({ fullPage: false, type: "jpeg", quality: 60 });
  const b64 = buf.toString("base64");
  const n = 3000;
  for (let i = 0; i * n < b64.length; i++) console.log(`IMG|${nome}|${i}|${b64.slice(i * n, (i + 1) * n)}`);
  console.log(`IMGFIM|${nome}|${Math.ceil(b64.length / n)}`);
}
async function medir(page: Page, chave: string, ids: Record<string, string>) {
  const r = await page.evaluate((ids) => {
    const o: Record<string, unknown> = { doc: document.documentElement.scrollHeight, janela: innerHeight, largura: [document.documentElement.scrollWidth, innerWidth] };
    for (const [k, sel] of Object.entries(ids)) {
      const el = document.querySelector(sel) as HTMLElement | null;
      if (!el) { o[k] = null; continue; }
      const b = el.getBoundingClientRect();
      o[k] = { y: Math.round(b.y), h: Math.round(b.height), fim: Math.round(b.bottom), w: Math.round(b.width) };
    }
    return o;
  }, ids);
  out(chave, r);
}
const EMAIL_IDS = { foto: '[data-testid="porta-foto-celular"]', h1: "h1", google: '[data-testid="bloco-social"] button', aviso: '[data-testid="aviso-email-google"]', ou: '[data-testid="divisor-ou"]', rotulo: '[data-testid="rotulo-email"]', continuar: '[data-testid="entrada-continuar"]', nota: '[data-testid="nota-sem-senha"]', termos: 'a[href="/termos"]', senha: '[data-testid="entrar-com-senha"]', cartao: '[data-testid="porta-cartao"]', fotoPc: 'img[src*="banner-simulador"]' };
const CODIGO_IDS = { h1: "h1", caixas: '[data-testid="caixas-codigo"]', entrar: 'form button[type="submit"]', reenviar: '[data-testid="reenviar-codigo"]', espera: '[data-testid="reenvio-espera"]', naoPediu: '[data-testid="codigo-nao-pediu"]' };

test.describe("E1840 capturas", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.use({ storageState: { cookies: [], origins: [] }, actionTimeout: 15_000, navigationTimeout: 30_000 });
  const criadas: string[] = [];
  test.afterAll(async () => { await apagarContas(criadas); });
  for (const [w, h] of [[390, 844], [390, 667], [390, 631], [390, 632], [390, 719], [390, 720], [390, 759], [390, 760], [390, 823], [390, 824], [768, 1024], [1440, 900]] as const) {
    test(`${w}x${h}`, async ({ page }) => {
      test.setTimeout(150_000);
      await page.setViewportSize({ width: w, height: h });
      await page.goto("/auth", { waitUntil: "load" });
      const tela = page.getByTestId("login-por-codigo");
      await expect(tela.getByPlaceholder("E-mail")).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(1_500);
      await page.evaluate(() => window.scrollTo(0, 0));
      await medir(page, `${w}x${h}|email`, EMAIL_IDS);
      out(`${w}x${h}|email|outro`, { outro: await page.getByRole("button", { name: /Usar outro e-mail/ }).count() });
      await foto(page, `${w}x${h}-email`);
      const email = `e1840-${h}-${novoSufixo()}@lab.vivanomads.test`;
      criadas.push(await criarConta({ email, nome: "Clara Cabe", role: "tenant" }, novaSenha()));
      await liberarLimiteCodigo();
      await expect(async () => {
        if (await page.getByTestId("campo-codigo").isVisible()) return;
        const campo = tela.getByPlaceholder("E-mail");
        if ((await campo.inputValue({ timeout: 4_000 })) !== email) await campo.fill(email, { timeout: 4_000 });
        await tela.getByRole("button", { name: "Continuar", exact: true }).click({ timeout: 4_000 });
        await expect(page.getByTestId("campo-codigo")).toBeVisible({ timeout: 8_000 });
      }).toPass({ timeout: 45_000 });
      await page.waitForTimeout(500);
      await page.evaluate(() => window.scrollTo(0, 0));
      await medir(page, `${w}x${h}|codigo`, CODIGO_IDS);
      const outro = page.getByRole("button", { name: /Usar outro e-mail/ });
      const b = await outro.boundingBox();
      out(`${w}x${h}|codigo|outro`, b ? { y: Math.round(b.y), fim: Math.round(b.y + b.height) } : null);
      await foto(page, `${w}x${h}-codigo`);
    });
  }
});
