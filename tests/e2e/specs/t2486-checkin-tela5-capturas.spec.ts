import { test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

/*
  t2486 — Check-in, tela 5 (Contestação) @E1387: as capturas de referência da t2475, tiradas do mockup
  checkin-checkout-completo (ramo `mockups`, commit 65c75e6b9) com a Inter da casa e as fotos trocadas por fundo liso.
  Recorte: a 390, o `.main` do telefone; a 1280, o `.wrap` de 1120; do topo do conteúdo até ao último bloco mais a margem
  de baixo. O recorte começa num píxel inteiro (o conteúdo é empurrado a fração que faltar).
  Só escreve a pedido, no workflow das linhas de base (so_capturas_checkin_tela5), na imagem oficial do Playwright: a mesma
  da prévia, que desenha o texto com a mesma largura. Numa corrida normal salta, e a t2475 compara com as do repositório.
  Regerar: GERAR_CAPTURAS_CHECKIN_TELA5=1 MOCKUP_CHECKIN_TELA5=<pasta com celular.html e desktop.html> npx playwright test
  tests/e2e/specs/t2486-checkin-tela5-capturas.spec.ts --project=chromium --trace off
*/
test.use({ storageState: { cookies: [], origins: [] } });
test.skip(process.env.GERAR_CAPTURAS_CHECKIN_TELA5 !== "1", "só regera com GERAR_CAPTURAS_CHECKIN_TELA5=1 (a t2475 compara com as capturas do repositório)");

const PASTA = "docs/capturas/checkin-tela5";
const FONTES = resolve("src/app/fonts");

const CSS =
  [400, 500, 600, 700, 800].map((w) => `@font-face{font-family:InterRef;font-weight:${w};src:url("file://${FONTES}/inter-latin-${w}-normal.woff2") format("woff2")}`).join("") +
  "body,body *{font-family:InterRef !important} .im{background-image:none !important;background:#eef2ef !important}";

test.beforeAll(() => mkdirSync(PASTA, { recursive: true }));

for (const [arquivo, largura, seletor] of [["celular", 390, ".main"], ["desktop", 1280, ".wrap"]] as const) {
  test(`t2486: tela5-${largura}.png`, async ({ page }) => {
    const pasta = resolve(process.env.MOCKUP_CHECKIN_TELA5 ?? "");
    await page.setViewportSize({ width: largura, height: 1000 });
    await page.goto(`file://${pasta}/${arquivo}.html`);
    await page.addStyleTag({ content: CSS });
    if (arquivo === "celular") await page.addStyleTag({ content: "body{padding:0 !important} .ph{width:390px !important;border-radius:0 !important}" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const fracao = await page.evaluate((sel) => {
      const el = [...document.querySelectorAll<HTMLElement>(sel)].find((e) => e.innerText.includes("O item contestado"))!;
      const y = el.getBoundingClientRect().y + scrollY;
      return y - Math.floor(y);
    }, seletor);
    if (fracao > 0) await page.addStyleTag({ content: `html{padding-top:${1 - fracao}px}` });
    await page.waitForTimeout(100);
    const caixa = await page.evaluate((sel) => {
      const el = [...document.querySelectorAll<HTMLElement>(sel)].find((e) => e.innerText.includes("O item contestado"))!;
      const r = el.getBoundingClientRect();
      const ultimo = el.lastElementChild!.getBoundingClientRect();
      const margem = parseFloat(getComputedStyle(el).paddingBottom);
      return { x: r.x + scrollX, y: r.y + scrollY, largura: r.width, altura: Math.ceil(ultimo.bottom - r.y + margem) };
    }, seletor);
    await page.screenshot({ path: `${PASTA}/tela5-${largura}.png`, clip: { x: caixa.x, y: caixa.y, width: caixa.largura, height: caixa.altura }, fullPage: true });
  });
}
