import { test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { vistaDaChegada } from "../../../src/lib/estadia/chegada-tela";
import { AGORA_TELA1, ENSAIO_TELA1 } from "../../../src/lib/estadia/tela1-ensaio";

/*
  t2541 — §29, fatia 1 ("A sua chegada"): as capturas de referência da t2540, tiradas da tela 1 do mockup
  checkin-checkout-completo (ramo `mockups`, commit 65c75e6b9) com a Inter da casa. Recorte: a 390, o `.main` do
  telefone; a 1280, o `.wrap` de 1120; do topo do conteúdo até ao botão mais a margem de baixo, num píxel inteiro.
  Diferenças em relação ao mockup (ver docs/capturas/estadia-chegada/LEIA-ME.md):
  - dados (na t2540 essas zonas ficam tapadas): o contexto e o "Como entrar" levam o texto do ensaio;
  - regras decididas que ganham ao mockup: a nota do endereço é a da A21 (as duas assinaturas, não "o aceite") e o
    "Ao chegar" diz "registra" (português do Brasil), não "regista";
  - no celular, o cartão do imóvel sai (como na tela 6; ver a PR, Dúvidas).
  Só escreve a pedido, no workflow das linhas de base (so_capturas_estadia_chegada), na imagem oficial do Playwright.
*/
test.use({ storageState: { cookies: [], origins: [] } });
test.skip(process.env.GERAR_CAPTURAS_ESTADIA_CHEGADA !== "1", "só regera com GERAR_CAPTURAS_ESTADIA_CHEGADA=1 (a t2540 compara com as capturas do repositório)");

const PASTA = "docs/capturas/estadia-chegada";
const FONTES = resolve("src/app/fonts");
const VISTA = vistaDaChegada(ENSAIO_TELA1, AGORA_TELA1);
if (!VISTA || VISTA.estado !== "aberta") throw new Error("o ensaio da tela 1 tem de abrir");

const CSS =
  [400, 500, 600, 700, 800].map((w) => `@font-face{font-family:InterRef;font-weight:${w};src:url("file://${FONTES}/inter-latin-${w}-normal.woff2") format("woff2")}`).join("") +
  "body,body *{font-family:InterRef !important}";

test.beforeAll(() => mkdirSync(PASTA, { recursive: true }));

for (const [arquivo, largura, seletor] of [["celular", 390, ".main"], ["desktop", 1280, ".wrap"]] as const) {
  test(`t2541: chegada-${largura}.png`, async ({ page }) => {
    const pasta = resolve(process.env.MOCKUP_CHECKIN_TELA5 ?? "");
    await page.setViewportSize({ width: largura, height: 1000 });
    await page.goto(`file://${pasta}/${arquivo}.html`);
    await page.addStyleTag({ content: CSS });
    if (arquivo === "celular") await page.addStyleTag({ content: "body{padding:0 !important} .ph{width:390px !important;border-radius:0 !important}" });
    await page.evaluate(
      ({ sel, contexto, nota, comoEntrar }) => {
        const el = [...document.querySelectorAll<HTMLElement>(sel)].find((e) => e.querySelector(".ttl")?.textContent === "A sua chegada")!;
        // O cartão do imóvel do celular (o .card sem padding, com a foto) fica fora desta tela; sai antes das trocas.
        el.querySelector<HTMLElement>('.card[style*="padding:0"]')?.remove();
        el.querySelector<HTMLElement>(".ctx")!.textContent = contexto;
        el.querySelector<HTMLElement>(".no")!.textContent = nota;
        const txts = [...el.querySelectorAll<HTMLElement>(".txt")];
        txts.find((p) => p.textContent?.startsWith("Fechadura"))!.textContent = comoEntrar;
        const ao = txts.find((p) => p.textContent?.includes("regista"))!;
        ao.lastChild!.textContent = ao.lastChild!.textContent!.replace("regista", "registra");
      },
      { sel: seletor, contexto: VISTA.contexto, nota: VISTA.endereco!.nota, comoEntrar: VISTA.comoEntrar.texto },
    );
    await page.evaluate(() => Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; })))));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const achar = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)].find((e) => e.querySelector(".ttl")?.textContent === "A sua chegada")!;
    const fracao = await page.evaluate(`(${achar.toString()})(${JSON.stringify(seletor)}).getBoundingClientRect().y % 1`) as number;
    if (fracao > 0) await page.addStyleTag({ content: `html{padding-top:${1 - fracao}px}` });
    await page.waitForTimeout(100);
    const caixa = (await page.evaluate(`(() => {
      const el = (${achar.toString()})(${JSON.stringify(seletor)});
      const r = el.getBoundingClientRect();
      const ultimo = el.lastElementChild.getBoundingClientRect();
      const margem = parseFloat(getComputedStyle(el).paddingBottom);
      return { x: r.x + scrollX, y: r.y + scrollY, largura: r.width, altura: Math.ceil(ultimo.bottom - r.y + margem) };
    })()`)) as { x: number; y: number; largura: number; altura: number };
    await page.screenshot({ path: `${PASTA}/chegada-${largura}.png`, clip: { x: caixa.x, y: caixa.y, width: caixa.largura, height: caixa.altura }, fullPage: true });
  });
}
