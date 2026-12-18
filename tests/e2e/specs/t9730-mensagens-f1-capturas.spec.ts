import { test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

/*
  t9730 — Mensagens, §29 fatia 1: as capturas de referência da t9729, tiradas das telas 1, 2 e 8 do mockup aprovado
  docs/mockups/mensagens-sequencia-completa-celular-17-12.html (Canal dos Muses, 17/12) com a Inter da casa.
  Recorte: o `.main` do telefone (390 de largura), do topo até à nota do fim mais a margem de baixo do mockup. O recorte
  começa num píxel inteiro (o conteúdo é empurrado a fração que faltar).
  Só escreve a pedido, no workflow das linhas de base (so_capturas_mensagens_f1), na imagem oficial do Playwright: a mesma
  da prévia, que desenha o texto com a mesma largura. Numa corrida normal salta, e a t9729 compara com as do repositório.
  Regerar: GERAR_CAPTURAS_MENSAGENS_F1=1 npx playwright test tests/e2e/specs/t9730-mensagens-f1-capturas.spec.ts
  --project=chromium --trace off
*/
test.use({ storageState: { cookies: [], origins: [] } });
test.skip(process.env.GERAR_CAPTURAS_MENSAGENS_F1 !== "1", "só regera com GERAR_CAPTURAS_MENSAGENS_F1=1 (a t9729 compara com as capturas do repositório)");

const PASTA = "docs/capturas/mensagens-f1";
const MOCKUP = resolve("docs/mockups/mensagens-sequencia-completa-celular-17-12.html");
const FONTES = resolve("src/app/fonts");

const CSS =
  [400, 500, 600, 700, 800].map((w) => `@font-face{font-family:InterRef;font-weight:${w};src:url("file://${FONTES}/inter-latin-${w}-normal.woff2") format("woff2")}`).join("") +
  "body,body *{font-family:InterRef !important} body{padding:0 !important} .cols{display:block !important} .col{width:390px !important} .ph{width:390px !important;border-radius:0 !important;box-shadow:none !important}";

test.beforeAll(() => mkdirSync(PASTA, { recursive: true }));

for (const tela of [1, 2, 8] as const) {
  test(`t9730: tela${tela}-390.png`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 1000 });
    await page.goto(`file://${MOCKUP}`);
    await page.addStyleTag({ content: CSS });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const fracao = await page.evaluate((t) => {
      const el = document.querySelectorAll<HTMLElement>(".col")[t - 1].querySelector<HTMLElement>(".main")!;
      const y = el.getBoundingClientRect().y + scrollY;
      return y - Math.floor(y);
    }, tela);
    if (fracao > 0) await page.addStyleTag({ content: `html{padding-top:${1 - fracao}px}` });
    await page.waitForTimeout(100);
    const caixa = await page.evaluate((t) => {
      const el = document.querySelectorAll<HTMLElement>(".col")[t - 1].querySelector<HTMLElement>(".main")!;
      const r = el.getBoundingClientRect();
      const ultimo = el.lastElementChild!.getBoundingClientRect();
      return { x: r.x + scrollX, y: r.y + scrollY, largura: r.width, altura: Math.ceil(ultimo.bottom - r.y + parseFloat(getComputedStyle(el).paddingBottom)) };
    }, tela);
    await page.screenshot({ path: `${PASTA}/tela${tela}-390.png`, clip: { x: caixa.x, y: caixa.y, width: caixa.largura, height: caixa.altura }, fullPage: true });
  });
}
