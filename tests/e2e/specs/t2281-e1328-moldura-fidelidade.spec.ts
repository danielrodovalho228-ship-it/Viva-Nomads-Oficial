import { test, expect, type Browser, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { mkdirSync, readFileSync } from "node:fs";
import { NO_LABORATORIO, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso, type PassoCadastro } from "../fixtures/cadastro";
import { prepararRascunho } from "../fixtures/rascunho-cadastro";
import { PASTA_CAPTURAS, capturasDoPrototipo, rotaDoPrototipo } from "../../../src/lib/prototipos/cadastro/fixtures";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels, type ZonaTapada } from "../../../src/lib/cadastro-v2/fidelidade";

/*
  t2281 — E1328 (Cadastro v2, etapa C): a MOLDURA do assistente real comparada com as capturas aprovadas do protótipo
  (docs/capturas/e1328-cadastro-v2, estado "meio preenchido"), a 390 e a 1440, nos Passos 1 a 9. Diferença tolerada:
  0,5% (src/lib/cadastro-v2/fidelidade.ts).
  Zonas comparadas: a barra do topo ("N de 10 · Nome" e os 10 passos) e o rodapé fixo (barra do passo, "Voltar",
  "Continuar"). Zona tapada: "Guardado há…" (data-testid v2-guardado / estado-salvamento).
  Os passos da barra do topo levam o estado das pendências do rascunho: quando o estado dos 10 passos do rascunho real
  não é o do rascunho de ensaio da captura, a fila dos passos é tapada (e a anotação diz), e compara-se o resto da barra.
  O conteúdo de cada passo (as etapas D em diante) e o Passo 10 (a revisão, E251) não entram aqui.
  As caixas da captura aprovada vêm do próprio protótipo, aberto na mesma largura (a rota existe fora da produção).
  Só no laboratório (o assistente real pede login).
  Mordida da Pista 3 (05/12, fugitivos P10–P13 do #4364): nada comparava a ROTA do protótipo com as capturas. A 2.ª parte
  desta spec compara a página inteira do protótipo, em cada etapa, estado e largura (as 96 capturas), com a base — a
  mesma tolerância de 0,5%, tapados "Guardado há…" e o mapa — e o texto visível da página, EXATO (o .txt da t2269). A base oficial é a regenerada no laboratório (PR de
  aprovação da Pista 3). Esta parte não pede login.
*/
const SAIDA = "tests/laboratorio/saida/t2281";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2281.${sufixo}@lab.vivanomads.test`, nome: "Moldura Fiel", role: "owner" as const };
const ids: Record<string, string> = {};
const PASSOS: PassoCadastro[] = ["tipo", "fotos", "endereco", "detalhes", "comodidades", "regras", "descricao", "preco", "disponibilidade"];
const LARGURAS = [
  { largura: 390, altura: 844 },
  { largura: 1440, altura: 900 },
] as const;
const ESCONDER = "nextjs-portal{display:none !important}";

type Caixa = { x: number; y: number; width: number; height: number };
const relativa = (c: Caixa | null, de: Caixa): ZonaTapada | null => (c ? { x: c.x - de.x, y: c.y - de.y, largura: c.width, altura: c.height } : null);

/** A caixa de um elemento em coordenadas da PÁGINA (a captura aprovada é a página inteira). */
const caixaNaPagina = (l: Locator) =>
  l.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), width: Math.round(r.width), height: Math.round(r.height) };
  });
const caixaOuNada = async (l: Locator) => ((await l.count()) ? caixaNaPagina(l.first()) : null);
const estadosDosPassos = (p: Page) => p.locator('[data-testid^="v2-topo-passo-"]').evaluateAll((es) => es.map((e) => e.getAttribute("data-estado")));

async function rgba(png: Buffer | string, recorte?: Caixa) {
  let img = sharp(png);
  if (recorte) img = img.extract({ left: recorte.x, top: recorte.y, width: recorte.width, height: recorte.height });
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), largura: info.width, altura: info.height };
}

/** O protótipo, aberto como na t2269: relógio fixo, rodapé no fim do documento. As caixas da captura aprovada. */
async function caixasDoPrototipo(browser: Browser, n: number, largura: number, altura: number) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, storageState: { cookies: [], origins: [] } });
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date("2026-12-04T12:00:00-03:00"));
  await p.goto(n === 5 ? rotaDoPrototipo(5, "meio", 1) : rotaDoPrototipo(n, "meio"));
  await expect(p.getByTestId("v2-moldura")).toBeVisible({ timeout: 30_000 });
  await p.evaluate(() => document.fonts.ready);
  await p.addStyleTag({ content: `[data-testid="v2-rodape"]{position:absolute !important} ${ESCONDER}` });
  const r = {
    topo: await caixaNaPagina(p.getByTestId("v2-topo")),
    fila: await caixaNaPagina(p.getByTestId("v2-topo").locator("ol")),
    rodape: await caixaNaPagina(p.getByTestId("v2-rodape")),
    guardado: await caixaOuNada(p.getByTestId("v2-guardado")),
    estados: await estadosDosPassos(p),
  };
  await ctx.close();
  return r;
}

test.describe("t2281 — E1328 etapa C: a moldura do assistente real igual às capturas aprovadas (0,5%)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 300_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.rascunho = await prepararRascunho(ids.dono, `Moldura t2281 ${sufixo}`);
    mkdirSync(SAIDA, { recursive: true });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const { largura, altura } of LARGURAS) {
    test(`${largura} px — barra do topo e rodapé dos Passos 1 a 9`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: largura, height: altura } });
      const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
      const falhas: string[] = [];
      for (const [i, passo] of PASSOS.entries()) {
        const n = i + 1;
        const aprovada = `${PASTA_CAPTURAS}/${n === 5 ? "passo-05-1" : `passo-${String(n).padStart(2, "0")}`}-meio-${largura}.png`;
        const proto = await caixasDoPrototipo(browser, n, largura, altura);

        await page.goto(`/dashboard/imoveis/novo?draft=${ids.rascunho}&etapa=${passo}`, { waitUntil: "domcontentloaded" });
        await noPasso(page, passo, 30_000);
        await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
        await page.evaluate(() => document.fonts.ready);
        await page.addStyleTag({ content: ESCONDER });
        await page.evaluate(() => window.scrollTo(0, 0));

        // 1. A barra do topo.
        const topo = page.getByTestId("v2-topo");
        const caixaTopo = (await topo.boundingBox())!;
        const estadosReais = await estadosDosPassos(page);
        const mesmaFila = JSON.stringify(estadosReais) === JSON.stringify(proto.estados);
        const tapadasTopo: ZonaTapada[] = [];
        if (!mesmaFila) {
          tapadasTopo.push(relativa(proto.fila, proto.topo)!, relativa((await topo.locator("ol").boundingBox())!, caixaTopo)!);
          test.info().annotations.push({ type: "fila tapada", description: `Passo ${n} a ${largura}: rascunho real ${estadosReais.join(",")} × ensaio ${proto.estados.join(",")}` });
        }
        const realTopo = await rgba(await topo.screenshot({ animations: "disabled", path: `${SAIDA}/passo-${n}-topo-${largura}.png` }));
        const aprovTopo = await rgba(aprovada, proto.topo);
        if (realTopo.largura !== aprovTopo.largura || realTopo.altura !== aprovTopo.altura) {
          falhas.push(`Passo ${n} a ${largura}: barra do topo ${realTopo.largura}×${realTopo.altura} × aprovada ${aprovTopo.largura}×${aprovTopo.altura}`);
        } else {
          const d = diferencaDePixels(realTopo.data, aprovTopo.data, realTopo.largura, realTopo.altura, tapadasTopo);
          test.info().annotations.push({ type: "topo", description: `Passo ${n} a ${largura}: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
          if (d.fracao > TOLERANCIA_FIDELIDADE) falhas.push(`Passo ${n} a ${largura}: barra do topo difere ${(d.fracao * 100).toFixed(3)}%`);
        }

        // 2. O rodapé fixo ("Guardado há…" tapado nos dois lados).
        const rodape = page.getByTestId("assistente-rodape");
        const caixaRodape = (await rodape.boundingBox())!;
        const guardado = page.getByTestId("estado-salvamento");
        const tapadasRodape = [
          relativa(proto.guardado, proto.rodape),
          (await guardado.count()) ? relativa(await guardado.boundingBox(), caixaRodape) : null,
        ].filter((z): z is ZonaTapada => !!z);
        const realRodape = await rgba(await rodape.screenshot({ animations: "disabled", path: `${SAIDA}/passo-${n}-rodape-${largura}.png` }));
        const aprovRodape = await rgba(aprovada, proto.rodape);
        if (realRodape.largura !== aprovRodape.largura || realRodape.altura !== aprovRodape.altura) {
          falhas.push(`Passo ${n} a ${largura}: rodapé ${realRodape.largura}×${realRodape.altura} × aprovado ${aprovRodape.largura}×${aprovRodape.altura}`);
        } else {
          const d = diferencaDePixels(realRodape.data, aprovRodape.data, realRodape.largura, realRodape.altura, tapadasRodape);
          test.info().annotations.push({ type: "rodapé", description: `Passo ${n} a ${largura}: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
          if (d.fracao > TOLERANCIA_FIDELIDADE) falhas.push(`Passo ${n} a ${largura}: rodapé difere ${(d.fracao * 100).toFixed(3)}%`);
        }
      }
      await ctx.close();
      expect(falhas, "a moldura real dentro de 0,5% das capturas aprovadas").toEqual([]);
    });
  }
});

test.describe("t2281 — o protótipo × as capturas aprovadas (as 96, página inteira, 0,5%)", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  for (const c of capturasDoPrototipo()) {
    test(`protótipo: ${c.arquivo}`, async ({ page }) => {
      // Como na t2269: relógio fixo, rodapé no fim do documento, sem o indicador do modo de desenvolvimento.
      await page.clock.setFixedTime(new Date("2026-12-04T12:00:00-03:00"));
      await page.setViewportSize({ width: c.largura, height: c.altura });
      await page.goto(c.rota);
      await expect(page.getByTestId("v2-moldura")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId("v2-topo-texto")).toHaveText(new RegExp(`^${c.n} de 10 · `));
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => [...document.images].every((i) => i.complete));
      await page.addStyleTag({ content: `[data-testid="v2-rodape"]{position:absolute !important} ${ESCONDER}` });
      const tapadas = (
        await Promise.all(['[data-testid="v2-guardado"]', '[data-mascara="mapa"]'].map((sel) => caixaOuNada(page.locator(sel))))
      ).filter((z): z is Caixa => !!z).map((z) => ({ x: z.x, y: z.y, largura: z.width, altura: z.height }));
      // O texto visível, exato (uma palavra trocada mexe em menos de 0,5% dos píxeis).
      expect(await page.locator("body").innerText(), `${c.arquivo}: o texto visível é o da captura aprovada`).toBe(
        readFileSync(`${PASTA_CAPTURAS}/${c.arquivo.replace(/\.png$/, ".txt")}`, "utf8"),
      );
      const real = await rgba(await page.screenshot({ fullPage: true, animations: "disabled" }));
      const base = await rgba(`${PASTA_CAPTURAS}/${c.arquivo}`);
      expect(`${real.largura}×${real.altura}`, "o tamanho da página é o da captura aprovada").toBe(`${base.largura}×${base.altura}`);
      const d = diferencaDePixels(real.data, base.data, real.largura, real.altura, tapadas);
      test.info().annotations.push({ type: "protótipo", description: `${c.arquivo}: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
      expect(d.fracao, `${c.arquivo}: ${(d.fracao * 100).toFixed(3)}% diferente`).toBeLessThanOrEqual(TOLERANCIA_FIDELIDADE);
    });
  }
});
