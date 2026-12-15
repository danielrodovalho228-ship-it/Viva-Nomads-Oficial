import { test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { vistaDoAcerto } from "../../../src/lib/estadia/acerto-de-saida";
import { ENSAIO_TELA6 } from "../../../src/lib/estadia/tela6-ensaio";

/*
  t2488 — Check-in, tela 6 (Acerto de saída) @E1387: as capturas de referência da t2487, tiradas do mockup
  checkin-checkout-completo (ramo `mockups`, commit 65c75e6b9) com a Inter da casa. Recorte: a 390, o `.main` do telefone;
  a 1280, o `.wrap` de 1120; do topo do conteúdo até ao rodapé mais a margem de baixo, a começar num píxel inteiro.
  Diferenças em relação ao mockup, que são dados e não forma (na t2487 essas zonas ficam tapadas):
  - a linha do contrato e a frase da devolução levam o texto do ensaio (o número real do contrato e o que está gravado:
    quem confirma a devolução é o morador, e o dono devolve direto ao morador);
  - no celular, o cartão do imóvel sai (fica para depois; ver a PR, Dúvidas).
  Só escreve a pedido, no workflow das linhas de base (so_capturas_checkin_tela6), na imagem oficial do Playwright, a
  mesma da prévia. Numa corrida normal salta.
*/
test.use({ storageState: { cookies: [], origins: [] } });
test.skip(process.env.GERAR_CAPTURAS_CHECKIN_TELA6 !== "1", "só regera com GERAR_CAPTURAS_CHECKIN_TELA6=1 (a t2487 compara com as capturas do repositório)");

const PASTA = "docs/capturas/checkin-tela6";
const FONTES = resolve("src/app/fonts");
const VISTA = vistaDoAcerto(ENSAIO_TELA6);

const CSS =
  [400, 500, 600, 700, 800].map((w) => `@font-face{font-family:InterRef;font-weight:${w};src:url("file://${FONTES}/inter-latin-${w}-normal.woff2") format("woff2")}`).join("") +
  "body,body *{font-family:InterRef !important}";

test.beforeAll(() => mkdirSync(PASTA, { recursive: true }));

for (const [arquivo, largura, seletor] of [["celular", 390, ".main"], ["desktop", 1280, ".wrap"]] as const) {
  test(`t2488: tela6-${largura}.png`, async ({ page }) => {
    const pasta = resolve(process.env.MOCKUP_CHECKIN_TELA5 ?? "");
    await page.setViewportSize({ width: largura, height: 1000 });
    await page.goto(`file://${pasta}/${arquivo}.html`);
    await page.addStyleTag({ content: CSS });
    if (arquivo === "celular") await page.addStyleTag({ content: "body{padding:0 !important} .ph{width:390px !important;border-radius:0 !important}" });
    await page.evaluate(
      ({ sel, contexto, devolucao }) => {
        const el = [...document.querySelectorAll<HTMLElement>(sel)].find((e) => e.innerText.includes("Acerto de saída"))!;
        el.querySelector<HTMLElement>(".ctx")!.textContent = contexto;
        const frase = [...el.querySelectorAll<HTMLElement>(".txt")].find((p) => p.textContent?.startsWith("Confirmada pelo"))!;
        frase.textContent = devolucao;
        // O cartão do imóvel do celular (o .card sem padding, com a foto) fica fora desta tela.
        el.querySelector<HTMLElement>('.card[style*="padding:0"]')?.remove();
      },
      { sel: seletor, contexto: VISTA.contexto, devolucao: VISTA.devolucao.texto },
    );
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const fracao = await page.evaluate((sel) => {
      const el = [...document.querySelectorAll<HTMLElement>(sel)].find((e) => e.innerText.includes("Acerto de saída"))!;
      const y = el.getBoundingClientRect().y + scrollY;
      return y - Math.floor(y);
    }, seletor);
    if (fracao > 0) await page.addStyleTag({ content: `html{padding-top:${1 - fracao}px}` });
    await page.waitForTimeout(100);
    const caixa = await page.evaluate((sel) => {
      const el = [...document.querySelectorAll<HTMLElement>(sel)].find((e) => e.innerText.includes("Acerto de saída"))!;
      const r = el.getBoundingClientRect();
      const ultimo = el.lastElementChild!.getBoundingClientRect();
      const margem = parseFloat(getComputedStyle(el).paddingBottom);
      return { x: r.x + scrollX, y: r.y + scrollY, largura: r.width, altura: Math.ceil(ultimo.bottom - r.y + margem) };
    }, seletor);
    await page.screenshot({ path: `${PASTA}/tela6-${largura}.png`, clip: { x: caixa.x, y: caixa.y, width: caixa.largura, height: caixa.altura }, fullPage: true });
  });
}
