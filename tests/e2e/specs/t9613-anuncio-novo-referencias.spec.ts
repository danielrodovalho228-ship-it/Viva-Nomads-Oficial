import { test, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { blocosNoNavegador, gerarReferenciaCelular, gerarReferenciaComputador, OPERACOES, OPERACOES_COMPUTADOR } from "../../../docs/capturas/anuncio-novo/referencia-celular.mjs";
import { BLOCOS, NOTAS_DE_DESENHO, ZONAS_DA_REFERENCIA, type Largura } from "../../../src/lib/anuncio/blocos-do-anuncio";

/*
  t9613: as referências da fidelidade da página nova do anúncio (t9612), tiradas do mockup pagina-anuncio-ube003-completa
  de 17/12 (ramo mockups, 61b432542). Segue a decisão do coordenador de 18/12, opção (A), com as quatro cercas:
  - 390: pelo script docs/capturas/anuncio-novo/referencia-celular.mjs, que faz só as quatro operações e falha se mexer
    em mais do que a moldura. O que alterou e as peças de largura fixa ficam em referencia-390.json.
  - 1280 (cerca 4 corrigida às dúvidas): o .page do mockup do computador, pelo mesmo script, só sem as anotações
    «melhoria»; não alarga nem junta.
  Condições da captura, fora do mockup: a letra é a Inter da casa, só a família (o script confere que nada mais do texto
  muda); o recorte começa num píxel inteiro (como na t2488).
  Zonas da moldura (resposta à dúvida 4), registadas em referencia-390.json e tapadas na t9612: a barra de estado (9:41)
  e os quatro cantos redondos do ecrã.
  Medida por bloco (decisão de 18/12): depois da captura, regista só a ler as caixas dos blocos do mapa
  (src/lib/anuncio/blocos-do-anuncio.ts), os textos de cada bloco (para a medida da estrutura) e as caixas das notas de
  desenho; falha se algum não se acha no mockup.
  Só escreve a pedido, no workflow das linhas de base (so_capturas_anuncio_novo), na imagem oficial do Playwright, a
  mesma da prévia. Numa corrida normal salta. Não se gera na máquina de quem constrói.
*/
test.use({ storageState: { cookies: [], origins: [] } });
test.skip(process.env.GERAR_REFERENCIAS_ANUNCIO_NOVO !== "1", "só regera com GERAR_REFERENCIAS_ANUNCIO_NOVO=1 (a t9612 compara com as referências do repositório)");

const PASTA = "docs/capturas/anuncio-novo";
const MOCKUP = () => resolve(process.env.MOCKUP_ANUNCIO_NOVO ?? "");
const FONTES = resolve("src/app/fonts");

test.beforeAll(() => mkdirSync(PASTA, { recursive: true }));

/** Os blocos e as zonas (notas, dados, regras) da referência, lidos depois da captura (não mexe no DOM). */
function lerBlocos(page: Page, largura: Largura, raiz: string) {
  return page.evaluate(blocosNoNavegador, {
    raiz,
    blocos: BLOCOS[largura].map((b) => ({ id: b.id, ...b.mockup })),
    // As notas de desenho (tipo 3) e as zonas de dados e de regra (tipos 1 e 2), cada uma com o seu tipo.
    notas: [...NOTAS_DE_DESENHO, ...ZONAS_DA_REFERENCIA]
      .filter((n) => n.larguras.includes(largura))
      .map((n) => ({ bloco: n.bloco, tipo: n.tipo, trecho: n.trecho, linha: "linha" in n ? n.linha : undefined })),
  });
}

test("t9613: referencia-390.png, pelo script das cercas", async ({ page }) => {
  const r = await gerarReferenciaCelular(page, `${MOCKUP()}/celular-17-12.html`, { pastaFontes: FONTES });
  const fracao = r.recorte.y - Math.floor(r.recorte.y);
  if (fracao > 0) await page.addStyleTag({ content: `html{padding-top:${1 - fracao}px}` });
  const recorte = await page.evaluate(() => {
    const s = document.querySelector(".phone[data-referencia] > .scr")!.getBoundingClientRect();
    return { x: s.x + scrollX, y: s.y + scrollY, width: s.width, height: Math.floor(s.height) };
  });
  // As zonas da moldura, em coordenadas do recorte: a barra de estado (com a ilha) e os cantos redondos do ecrã.
  const zonasDaMoldura = await page.evaluate(() => {
    const scr = document.querySelector(".phone[data-referencia] > .scr")!;
    const m = scr.getBoundingClientRect();
    const st = scr.querySelector(":scope > .status")!.getBoundingClientRect();
    const raio = Math.ceil(parseFloat(getComputedStyle(scr).borderTopLeftRadius));
    const alt = Math.floor(m.height);
    return [
      { nome: "barra de estado", x: 0, y: 0, largura: Math.ceil(m.width), altura: Math.ceil(st.bottom - m.y) },
      { nome: "canto de cima à esquerda", x: 0, y: 0, largura: raio, altura: raio },
      { nome: "canto de cima à direita", x: Math.ceil(m.width) - raio, y: 0, largura: raio, altura: raio },
      { nome: "canto de baixo à esquerda", x: 0, y: alt - raio, largura: raio, altura: raio },
      { nome: "canto de baixo à direita", x: Math.ceil(m.width) - raio, y: alt - raio, largura: raio, altura: raio },
    ];
  });
  await page.screenshot({ path: `${PASTA}/referencia-390.png`, clip: recorte, fullPage: true });
  const { blocos, zonas: zonasDaReferencia } = await lerBlocos(page, 390, ".phone[data-referencia] > .scr");
  writeFileSync(
    `${PASTA}/referencia-390.json`,
    `${JSON.stringify({ mockup: "61b432542:docs/mockups/pagina-anuncio-ube003-completa-celular-17-12.html", operacoes: OPERACOES, alterados: r.alterados, larguraFixa: r.fixas, elementosDoConteudo: r.elementos, recorte, zonasDaMoldura, blocos, zonasDaReferencia }, null, 2)}\n`,
  );
  test.info().annotations.push({ type: "referencia-390", description: `${recorte.width}×${recorte.height}; ${r.alterados.join(" | ")}; largura fixa: ${r.fixas.join(", ") || "nenhuma"}` });
});

test("t9613: referencia-1280.png, o .page do mockup pelo mesmo script, só sem as anotações", async ({ page }) => {
  const r = await gerarReferenciaComputador(page, `${MOCKUP()}/desktop-17-12.html`, { pastaFontes: FONTES });
  const fracao = r.recorte.y - Math.floor(r.recorte.y);
  if (fracao > 0) await page.addStyleTag({ content: `html{padding-top:${1 - fracao}px}` });
  const recorte = await page.evaluate(() => {
    const s = document.querySelector(".page")!.getBoundingClientRect();
    return { x: s.x + scrollX, y: s.y + scrollY, width: s.width, height: Math.floor(s.height) };
  });
  await page.screenshot({ path: `${PASTA}/referencia-1280.png`, clip: recorte, fullPage: true });
  const { blocos, zonas: zonasDaReferencia } = await lerBlocos(page, 1280, ".page");
  writeFileSync(
    `${PASTA}/referencia-1280.json`,
    `${JSON.stringify({ mockup: "61b432542:docs/mockups/pagina-anuncio-ube003-completa-desktop-17-12.html", operacoes: OPERACOES_COMPUTADOR, alterados: r.alterados, elementosDoConteudo: r.elementos, recorte, zonasDaMoldura: [], blocos, zonasDaReferencia }, null, 2)}\n`,
  );
  test.info().annotations.push({ type: "referencia-1280", description: `${recorte.width}×${recorte.height}; ${r.alterados.join(" | ")}` });
});
