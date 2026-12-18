import { test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

/*
  t9734 — Mensagens, §29 fatia d1 (computador): a captura de referência da t9733, tirada da coluna da esquerda (.side)
  do mockup aprovado docs/mockups/mensagens-sequencia-completa-desktop-17-12.html (Canal dos Muses, 17/12) com a Inter da
  casa, a 1280. O mockup do computador tem uma só tela: a lista do proprietário (os dados da tela 8 do celular) com a
  Marina aberta. Recorte: a .side inteira (360 de largura, a altura do .body). O recorte começa num píxel inteiro (o
  conteúdo é empurrado a fração que faltar).
  Só escreve a pedido, no workflow das linhas de base (so_capturas_mensagens_d1), na imagem oficial do Playwright: a mesma
  da prévia. Numa corrida normal salta, e a t9733 compara com a do repositório.
  Regerar: GERAR_CAPTURAS_MENSAGENS_D1=1 npx playwright test tests/e2e/specs/t9734-mensagens-d1-capturas.spec.ts
  --project=chromium --trace off
*/
test.use({ storageState: { cookies: [], origins: [] } });
test.skip(process.env.GERAR_CAPTURAS_MENSAGENS_D1 !== "1", "só regera com GERAR_CAPTURAS_MENSAGENS_D1=1 (a t9733 compara com a captura do repositório)");

const PASTA = "docs/capturas/mensagens-d1";
const MOCKUP = resolve("docs/mockups/mensagens-sequencia-completa-desktop-17-12.html");
const FONTES = resolve("src/app/fonts");

const CSS = [400, 500, 600, 700, 800].map((w) => `@font-face{font-family:InterRef;font-weight:${w};src:url("file://${FONTES}/inter-latin-${w}-normal.woff2") format("woff2")}`).join("") + "body,body *{font-family:InterRef !important}";

test.beforeAll(() => mkdirSync(PASTA, { recursive: true }));

test("t9734: computador-8-1280.png (a .side do mockup do computador)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(`file://${MOCKUP}`);
  await page.addStyleTag({ content: CSS });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const fracao = await page.evaluate(() => {
    const y = document.querySelector<HTMLElement>(".side")!.getBoundingClientRect().y + scrollY;
    return y - Math.floor(y);
  });
  if (fracao > 0) await page.addStyleTag({ content: `html{padding-top:${1 - fracao}px}` });
  await page.waitForTimeout(100);
  const caixa = await page.evaluate(() => {
    const r = document.querySelector<HTMLElement>(".side")!.getBoundingClientRect();
    return { x: r.x + scrollX, y: r.y + scrollY, largura: r.width, altura: Math.ceil(r.height) };
  });
  await page.screenshot({ path: `${PASTA}/computador-8-1280.png`, clip: { x: caixa.x, y: caixa.y, width: caixa.largura, height: caixa.altura }, fullPage: true });
});
