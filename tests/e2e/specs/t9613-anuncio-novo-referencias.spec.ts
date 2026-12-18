import { test } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { gerarReferenciaCelular, OPERACOES } from "../../../docs/capturas/anuncio-novo/referencia-celular.mjs";

/*
  t9613: as referências da fidelidade da página nova do anúncio (t9612), tiradas do mockup pagina-anuncio-ube003-completa
  de 17/12 (ramo mockups, 61b432542). Segue a decisão do coordenador de 18/12, opção (A), com as quatro cercas:
  - 390: pelo script docs/capturas/anuncio-novo/referencia-celular.mjs, que faz só as quatro operações e falha se mexer
    em mais do que a moldura. O que alterou e as peças de largura fixa ficam em referencia-390.json.
  - 1280: o .page do mockup do computador, sem lhe tocar.
  Condição da captura, fora do mockup: o recorte começa num píxel inteiro (como na t2488).
  Só escreve a pedido, no workflow das linhas de base (so_capturas_anuncio_novo), na imagem oficial do Playwright, a
  mesma da prévia. Numa corrida normal salta. Não se gera na máquina de quem constrói.
*/
test.use({ storageState: { cookies: [], origins: [] } });
test.skip(process.env.GERAR_REFERENCIAS_ANUNCIO_NOVO !== "1", "só regera com GERAR_REFERENCIAS_ANUNCIO_NOVO=1 (a t9612 compara com as referências do repositório)");

const PASTA = "docs/capturas/anuncio-novo";
const MOCKUP = () => resolve(process.env.MOCKUP_ANUNCIO_NOVO ?? "");

test.beforeAll(() => mkdirSync(PASTA, { recursive: true }));

test("t9613: referencia-390.png, pelo script das cercas", async ({ page }) => {
  const r = await gerarReferenciaCelular(page, `${MOCKUP()}/celular-17-12.html`);
  const fracao = r.recorte.y - Math.floor(r.recorte.y);
  if (fracao > 0) await page.addStyleTag({ content: `html{padding-top:${1 - fracao}px}` });
  const recorte = await page.evaluate(() => {
    const s = document.querySelector(".phone[data-referencia] > .scr")!.getBoundingClientRect();
    return { x: s.x + scrollX, y: s.y + scrollY, width: s.width, height: Math.floor(s.height) };
  });
  await page.screenshot({ path: `${PASTA}/referencia-390.png`, clip: recorte, fullPage: true });
  writeFileSync(
    `${PASTA}/referencia-390.json`,
    `${JSON.stringify({ mockup: "61b432542:docs/mockups/pagina-anuncio-ube003-completa-celular-17-12.html", operacoes: OPERACOES, alterados: r.alterados, larguraFixa: r.fixas, elementosDoConteudo: r.elementos, recorte }, null, 2)}\n`,
  );
  test.info().annotations.push({ type: "referencia-390", description: `${recorte.width}×${recorte.height}; ${r.alterados.join(" | ")}; largura fixa: ${r.fixas.join(", ") || "nenhuma"}` });
});

test("t9613: referencia-1280.png, o .page do mockup sem lhe tocar", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(`file://${MOCKUP()}/desktop-17-12.html`);
  await page.evaluate(() => document.fonts.ready);
  const y = await page.evaluate(() => document.querySelector(".page")!.getBoundingClientRect().y + scrollY);
  if (y - Math.floor(y) > 0) await page.addStyleTag({ content: `html{padding-top:${1 - (y - Math.floor(y))}px}` });
  const recorte = await page.evaluate(() => {
    const s = document.querySelector(".page")!.getBoundingClientRect();
    return { x: s.x + scrollX, y: s.y + scrollY, width: s.width, height: Math.floor(s.height) };
  });
  await page.screenshot({ path: `${PASTA}/referencia-1280.png`, clip: recorte, fullPage: true });
  test.info().annotations.push({ type: "referencia-1280", description: `${recorte.width}×${recorte.height}` });
});
