import { test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

/*
  t9732 — Mensagens, §29 fatia 2: as capturas de referência da t9731, tiradas das telas 7, 9 e 14 do mockup aprovado
  docs/mockups/mensagens-sequencia-completa-celular-17-12.html (Canal dos Muses, 17/12) com a Inter da casa.
  Recorte: do topo do `.main` (o "← Voltar") até ao fim do telefone (o campo de escrever e, na tela 9, a nota). A barra de
  estado e o cabeçalho da Viva ficam de fora: são a casca do menu único, que já tem a sua prova. O recorte
  começa num píxel inteiro (o conteúdo é empurrado a fração que faltar).
  Só escreve a pedido, no workflow das linhas de base (so_capturas_mensagens_f2), na imagem oficial do Playwright: a mesma
  da prévia, que desenha o texto com a mesma largura. Numa corrida normal salta, e a t9731 compara com as do repositório.
  Regerar: GERAR_CAPTURAS_MENSAGENS_F2=1 npx playwright test tests/e2e/specs/t9732-mensagens-f2-capturas.spec.ts
  --project=chromium --trace off
*/
test.use({ storageState: { cookies: [], origins: [] } });
test.skip(process.env.GERAR_CAPTURAS_MENSAGENS_F2 !== "1", "só regera com GERAR_CAPTURAS_MENSAGENS_F2=1 (a t9731 compara com as capturas do repositório)");

const PASTA = "docs/capturas/mensagens-f2";
const MOCKUP = resolve("docs/mockups/mensagens-sequencia-completa-celular-17-12.html");
const FONTES = resolve("src/app/fonts");

const CSS =
  [400, 500, 600, 700, 800].map((w) => `@font-face{font-family:InterRef;font-weight:${w};src:url("file://${FONTES}/inter-latin-${w}-normal.woff2") format("woff2")}`).join("") +
  "body,body *{font-family:InterRef !important} body{padding:0 !important} .cols{display:block !important} .col{width:390px !important} .ph{width:390px !important;border-radius:0 !important;box-shadow:none !important}";

test.beforeAll(() => mkdirSync(PASTA, { recursive: true }));

for (const tela of [7, 9, 14] as const) {
  test(`t9732: tela${tela}-390.png`, async ({ page }) => {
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
      const fim = el.closest<HTMLElement>(".ph")!.getBoundingClientRect();
      return { x: r.x + scrollX, y: r.y + scrollY, largura: r.width, altura: Math.ceil(fim.bottom - r.y) };
    }, tela);
    await page.screenshot({ path: `${PASTA}/tela${tela}-390.png`, clip: { x: caixa.x, y: caixa.y, width: caixa.largura, height: caixa.altura }, fullPage: true });
  });
}
