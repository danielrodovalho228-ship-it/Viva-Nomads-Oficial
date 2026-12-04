import { test, expect, type Page, type Locator } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, liberarLimiteCodigo, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/* ENSAIO (nunca mergear) — ORDEM-DUET-1788: capturas e medidas da V1 do E1311, impressas no registo. */

const out = (k: string, v: unknown) => console.log(`V1|${k}|${JSON.stringify(v)}`);

async function caixa(l: Locator) {
  if ((await l.count()) === 0) return null;
  const f = l.first();
  if (!(await f.isVisible())) return { visivel: false };
  const b = await f.boundingBox();
  return b ? { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } : null;
}
async function estilo(l: Locator, props: string[]) {
  if ((await l.count()) === 0) return null;
  return l.first().evaluate((el, ps) => {
    const cs = getComputedStyle(el as Element);
    return Object.fromEntries(ps.map((p) => [p, cs.getPropertyValue(p)]));
  }, props);
}
async function foto(page: Page, nome: string) {
  const buf = await page.screenshot({ fullPage: true, type: "jpeg", quality: 60 });
  const b64 = buf.toString("base64");
  const n = 3000;
  for (let i = 0; i * n < b64.length; i++) console.log(`IMG|${nome}|${i}|${b64.slice(i * n, (i + 1) * n)}`);
  console.log(`IMGFIM|${nome}|${Math.ceil(b64.length / n)}`);
}

test.describe("E1788 capturas", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.use({ storageState: { cookies: [], origins: [] }, actionTimeout: 15_000, navigationTimeout: 30_000 });
  const criadas: string[] = [];
  test.afterAll(async () => {
    await apagarContas(criadas);
  });
  for (const [w, h] of [[1440, 900], [390, 844]] as const) {
    test(`${w}`, async ({ page }) => {
      test.setTimeout(150_000);
      await page.setViewportSize({ width: w, height: h });
      await page.goto("/auth", { waitUntil: "load" });
      const tela = page.getByTestId("login-por-codigo");
      await expect(tela.getByPlaceholder("E-mail")).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(1_500);
      const google = page.getByRole("button", { name: "Continuar com o Google" });
      const apple = page.getByTestId("login-apple");
      const sel: Record<string, Locator> = {
        h1: page.getByRole("heading", { level: 1 }),
        google, apple,
        ou: page.getByTestId("divisor-ou"),
        aviso: page.getByTestId("aviso-email-google"),
        rotuloEmail: page.locator("label", { hasText: /^E-mail$/ }),
        email: tela.getByPlaceholder("E-mail"),
        continuar: page.getByTestId("entrada-continuar"),
        nota: page.getByTestId("nota-sem-senha"),
        termos: page.getByText("Ao continuar, você aceita os"),
        senha: page.getByTestId("entrar-com-senha"),
        voltar: page.getByTestId("auth-voltar-site"),
        fotoCel: page.getByTestId("porta-foto-celular"),
        cartao: page.getByTestId("porta-cartao"),
        fotoPc: page.locator('img[src*="banner-simulador"]'),
        tituloFoto: page.getByTestId("porta-titulo-foto"),
      };
      const pos: Record<string, unknown> = {};
      for (const [k, l] of Object.entries(sel)) pos[k] = await caixa(l);
      out(`${w}|email|pos`, pos);
      out(`${w}|email|textos`, {
        h1: await sel.h1.first().innerText(),
        nota: await sel.nota.innerText().catch(() => null),
        termos: await sel.termos.first().evaluate((e) => (e as HTMLElement).innerText).catch(() => null),
        links: await page.locator('a[href="/termos"], a[href="/privacidade"]').evaluateAll((as) => as.map((a) => `${(a as HTMLElement).innerText}->${a.getAttribute("href")}`)),
        google: (await google.count()) ? await google.innerText() : null,
        apple: (await apple.count()) ? await apple.innerText() : null,
        googleSvg: await page.getByTestId("logo-google").evaluateAll((s) => s.map((x) => [...x.querySelectorAll("path")].map((p) => p.getAttribute("fill")))),
        imgs: await page.locator("img").evaluateAll((is) => is.map((i) => [i.getAttribute("src")?.slice(0, 60), i.getAttribute("alt"), (i as HTMLElement).offsetWidth > 0])),
        legenda: await page.getByTestId("porta-veu-base").innerText().catch(() => null),
        scroll: await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]),
      });
      out(`${w}|email|estilos`, {
        google: await estilo(google, ["height", "border-radius", "background-color", "border-color", "width"]),
        apple: await estilo(apple, ["height", "border-radius", "background-color", "color", "width"]),
        continuar: await estilo(sel.continuar, ["height", "border-radius", "background-color", "width"]),
        email: await estilo(sel.email, ["width"]),
        cartao: await estilo(sel.cartao, ["border-top-width", "border-top-color", "border-radius", "background-color", "box-shadow"]),
        formulario: await estilo(page.getByTestId("porta-formulario"), ["background-color"]),
        rotulo: await estilo(page.getByTestId("rotulo-email"), ["font-size", "font-weight", "color"]),
        fotoCel: await estilo(sel.fotoCel, ["border-radius", "border-top-width"]),
      });
      await foto(page, `${w}-email`);

      const email = `e1788-${w}-${novoSufixo()}@lab.vivanomads.test`;
      criadas.push(await criarConta({ email, nome: "Eva Entrada", role: "tenant" }, novaSenha()));
      await liberarLimiteCodigo();
      await expect(async () => {
        if (await page.getByTestId("campo-codigo").isVisible()) return;
        const campo = tela.getByPlaceholder("E-mail");
        if ((await campo.inputValue({ timeout: 4_000 })) !== email) await campo.fill(email, { timeout: 4_000 });
        await tela.getByRole("button", { name: "Continuar", exact: true }).click({ timeout: 4_000 });
        await expect(page.getByTestId("campo-codigo")).toBeVisible({ timeout: 8_000 });
      }).toPass({ timeout: 45_000 });
      const campo = page.getByTestId("campo-codigo");
      await campo.click();
      await campo.pressSequentially("123");
      const spans = page.getByTestId("caixas-codigo").locator("span");
      const props = ["border-top-color", "border-top-width", "box-shadow", "background-color"];
      out(`${w}|codigo|caixas`, {
        n: await spans.count(),
        cheia0: await estilo(spans.nth(0), props),
        ativa3: await estilo(spans.nth(3), props),
        vazia5: await estilo(spans.nth(5), props),
        cheia0Box: await caixa(spans.nth(0)),
        estados: await spans.evaluateAll((ss) => ss.map((x) => x.getAttribute("data-estado"))),
        campoOutline: await estilo(campo, ["outline-style", "outline-width", "outline-color"]),
        ativa3Radius: await estilo(spans.nth(3), ["border-radius", "border-top-width"]),
      });
      await foto(page, `${w}-codigo-foco`);
      await campo.evaluate((e) => (e as HTMLInputElement).blur());
      out(`${w}|codigo|semfoco`, { ativa3: await estilo(spans.nth(3), props), vazia5: await estilo(spans.nth(5), props), cheia0: await estilo(spans.nth(0), props) });
      const c: Record<string, Locator> = {
        h1: page.getByRole("heading", { level: 1 }),
        subtitulo: page.getByText(/Enviamos um código de/),
        aviso: page.getByTestId("codigo-aviso"),
        caixas: page.getByTestId("caixas-codigo"),
        soVale: page.getByTestId("codigo-so-vale-o-ultimo"),
        entrar: page.getByRole("button", { name: "Entrar", exact: true }),
        reenviar: page.getByTestId("reenviar-codigo"),
        espera: page.getByTestId("reenvio-espera"),
        outro: page.getByRole("button", { name: /Usar outro e-mail/ }),
        naoPediu: page.getByText(/Não pediu este código/),
        fotoCel: page.getByTestId("porta-foto-celular"),
        fotoPc: page.locator('img[src*="banner-simulador"]'),
      };
      const pc: Record<string, unknown> = {};
      for (const [k, l] of Object.entries(c)) pc[k] = await caixa(l);
      out(`${w}|codigo|pos`, pc);
      out(`${w}|codigo|textos`, {
        h1: await c.h1.first().innerText(),
        subtitulo: await c.subtitulo.first().innerText().catch(() => null),
        espera: await c.espera.innerText().catch(() => null),
        reenviar: await c.reenviar.innerText().catch(() => null),
        textboxes: await page.getByRole("textbox").count(),
      });
    });
  }
});
