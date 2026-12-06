import { test, expect, type Browser, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";
import { emDiasBR, prepararRascunho } from "../fixtures/rascunho-cadastro";
import { PASTA_CAPTURAS, rotaDoPrototipo } from "../../../src/lib/prototipos/cadastro/fixtures";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels } from "../../../src/lib/cadastro-v2/fidelidade";

/*
  t2297 — E1328 (Cadastro v2, etapa D, Passo 9 — Disponibilidade): o CONTEÚDO do passo no assistente real comparado com
  as capturas aprovadas do protótipo (docs/capturas/e1328-cadastro-v2/passo-09-{vazio,meio}-{390,1440}.png), 0,5%
  (src/lib/cadastro-v2/fidelidade.ts). A moldura (barra do topo e rodapé) já é a t2281.
  Zona comparada: da pergunta ("A partir de quando o imóvel está livre?") ao fim do passo (data-testid v2-conteudo) — o
  passo INTEIRO (regra W-1: nada abaixo da zona, fora da comparação): "Já está livre" e "Escolher a data", nada escolhido
  (W-3), a linha "Estadia de 30 a 180 dias" e os opcionais em grupos fechados (disponível até, duração da estadia,
  calendário, faixas de prazo). Sem zona tapada. O texto da zona é EXATO.
  Os dois estados do ensaio têm a disponibilidade sem resposta; o rascunho do laboratório também (sem availableFrom).
  O estado "com erro" não entra: o protótipo mostra uma data passada recusada, e o calendário real nem deixa escolher o
  passado (min = hoje); a frase e a borda do erro são prendidas pela prova de renderização (e1328-passo9.render.test.ts).
  A 3.ª prova: o comportamento — "Escolher a data" abre o calendário em linha e o dia tocado fica gravado; "Já está livre"
  grava hoje e fecha o calendário; a janela curta (E137) aparece junto do calendário e abre os grupos que a causam.
  As caixas da captura aprovada vêm do próprio protótipo, aberto na mesma largura. Só no laboratório (o assistente pede login).
*/
const SAIDA = "tests/laboratorio/saida/t2297";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2297.${sufixo}@lab.vivanomads.test`, nome: "Passo Nove Fiel", role: "owner" as const };
const ids: Record<string, string> = {};
const LARGURAS = [
  { largura: 390, altura: 844 },
  { largura: 1440, altura: 900 },
] as const;
const ESTADOS = ["meio", "vazio"] as const;
const ESCONDER = "nextjs-portal{display:none !important}";

type Caixa = { x: number; y: number; width: number; height: number };
const caixaNaPagina = (l: Locator) =>
  l.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), width: Math.round(r.width), height: Math.round(r.height) };
  });

/** A zona: da coluna do formulário, do topo da pergunta ao fim do bloco aprovado. */
async function zona(coluna: Locator, pergunta: Locator, conteudo: Locator): Promise<Caixa> {
  const col = await caixaNaPagina(coluna);
  const per = await caixaNaPagina(pergunta);
  const cont = await caixaNaPagina(conteudo);
  return { x: col.x, y: per.y, width: col.width, height: cont.y + cont.height - per.y };
}
/**
 * L3 (W-1, como na t2295): o primeiro elemento visível DEPOIS do conteúdo do passo, dentro da coluna do formulário, tem
 * de ser o rodapé do passo ("Para publicar, falta:") — nada desenhado ali, fora da zona comparada.
 */
const depoisDoConteudo = (p: Page, coluna: string) =>
  p.evaluate((sel) => {
    const col = document.querySelector(sel);
    const cont = col?.querySelector('[data-testid="v2-conteudo"]');
    if (!col || !cont) return "sem coluna ou conteúdo";
    for (const el of Array.from(col.querySelectorAll<HTMLElement>("*"))) {
      if (cont.contains(el) || !(cont.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === "hidden") continue;
      return el.dataset.testid ?? `${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 60)}"`;
    }
    return "nada";
  }, coluna);
const RODAPE_DO_PASSO = "v2-para-publicar-falta";
/** O texto da zona: a pergunta (o Passo 9 não tem linha de ajuda) e o conteúdo. */
const textoDaZona = (pergunta: Locator, conteudo: Locator) => Promise.all([pergunta.innerText(), conteudo.innerText()]).then((a) => a.join("\n"));

async function rgba(png: Buffer | string, recorte?: Caixa) {
  let img = sharp(png);
  if (recorte) img = img.extract({ left: recorte.x, top: recorte.y, width: recorte.width, height: recorte.height });
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), largura: info.width, altura: info.height };
}

/** O protótipo, aberto como na t2269 (relógio fixo, rodapé no fim do documento): a zona e o texto da captura aprovada. */
async function doPrototipo(browser: Browser, rota: string, largura: number, altura: number) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, storageState: { cookies: [], origins: [] } });
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date("2026-12-04T12:00:00-03:00"));
  await p.goto(rota);
  await expect(p.getByTestId("v2-moldura")).toBeVisible({ timeout: 30_000 });
  await p.evaluate(() => document.fonts.ready);
  await p.addStyleTag({ content: `[data-testid="v2-rodape"]{position:absolute !important} ${ESCONDER}` });
  const pergunta = p.getByTestId("v2-pergunta");
  const conteudo = p.getByTestId("v2-conteudo");
  const r = { zona: await zona(p.getByTestId("v2-formulario"), pergunta, conteudo), texto: await textoDaZona(pergunta, conteudo), depois: await depoisDoConteudo(p, '[data-testid="v2-formulario"]') };
  await ctx.close();
  return r;
}

async function abrirPasso9(page: Page, id: string) {
  await page.goto(`/dashboard/imoveis/novo?draft=${id}&etapa=disponibilidade`, { waitUntil: "domcontentloaded" });
  await noPasso(page, "disponibilidade", 30_000);
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

/** O que o rascunho gravou (draft_data), lido pelo adm() das fixtures. */
async function gravado(id: string): Promise<Record<string, unknown>> {
  const { data, error } = await adm().from("properties").select("draft_data").eq("id", id).single();
  if (error) throw error;
  return (data!.draft_data ?? {}) as Record<string, unknown>;
}

test.describe("t2297 — E1328 etapa D: o Passo 9 do assistente real igual às capturas aprovadas (0,5%)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 300_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    for (const estado of [...ESTADOS, "comportamento"]) ids[estado] = await prepararRascunho(ids.dono, `Passo 9 t2297 ${estado} ${sufixo}`, { propertyType: "apartamento" }, 0);
    mkdirSync(SAIDA, { recursive: true });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const { largura, altura } of LARGURAS) {
    test(`${largura} px — vazio e meio preenchido`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: largura, height: altura } });
      const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
      const falhas: string[] = [];
      for (const estado of ESTADOS) {
        const nome = `passo-09-${estado}-${largura}.png`;
        const proto = await doPrototipo(browser, rotaDoPrototipo(9, estado), largura, altura);
        await abrirPasso9(page, ids[estado]);
        await page.evaluate(() => document.fonts.ready);
        // O rodapé fixo sai da frente (a t2281 compara-o); o indicador do Next também.
        const estilo = await page.addStyleTag({ content: `[data-testid="assistente-rodape"]{visibility:hidden !important} ${ESCONDER}` });
        await page.evaluate(() => window.scrollTo(0, 0));
        const pergunta = page.getByTestId("passo-titulo");
        const conteudo = page.getByTestId("v2-conteudo");
        const texto = await textoDaZona(pergunta, conteudo);
        if (texto !== proto.texto) falhas.push(`${estado} a ${largura}: o texto difere\n— real:\n${texto}\n— aprovado:\n${proto.texto}`);
        const depois = await depoisDoConteudo(page, '[data-testid="novo-coluna-form"]');
        if (proto.depois !== RODAPE_DO_PASSO) falhas.push(`${estado} a ${largura}: no protótipo, depois do conteúdo vem ${proto.depois}`);
        if (depois !== RODAPE_DO_PASSO) falhas.push(`${estado} a ${largura}: depois do conteúdo do passo vem ${depois}, não o rodapé do passo (W-1)`);
        const z = await zona(page.getByTestId("novo-coluna-form"), pergunta, conteudo);
        const real = await rgba(await page.screenshot({ fullPage: true, animations: "disabled", clip: z, path: `${SAIDA}/${nome}` }));
        await estilo.evaluate((e) => (e as Element).remove());
        const aprov = await rgba(`${PASTA_CAPTURAS}/${nome}`, proto.zona);
        if (real.largura !== aprov.largura || real.altura !== aprov.altura) {
          falhas.push(`${estado} a ${largura}: zona ${real.largura}×${real.altura} × aprovada ${aprov.largura}×${aprov.altura}`);
          continue;
        }
        const d = diferencaDePixels(real.data, aprov.data, real.largura, real.altura, []);
        test.info().annotations.push({ type: estado, description: `${largura} px: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
        if (d.fracao > TOLERANCIA_FIDELIDADE) falhas.push(`${estado} a ${largura}: difere ${(d.fracao * 100).toFixed(3)}%`);
      }
      await ctx.close();
      expect(falhas, "o conteúdo do Passo 9 real dentro de 0,5% das capturas aprovadas").toEqual([]);
    });
  }

  test("'Escolher a data' abre o calendário e grava o dia; 'Já está livre' grava hoje; a janela curta fica junto (W-1)", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
    const id = ids.comportamento;
    await abrirPasso9(page, id);
    // W-3: nada escolhido, sem calendário; nenhum grupo aberto.
    await expect(page.getByTestId("v2-ja-livre").locator("input")).not.toBeChecked();
    await expect(page.getByTestId("v2-escolher-data").locator("input")).not.toBeChecked();
    await expect(page.getByTestId("v2-calendario")).toHaveCount(0);
    await expect(page.locator('[data-testid^="v2-grupo-"][open]')).toHaveCount(0);

    // "Escolher a data": o calendário em linha; o dia tocado fica gravado (daqui a 40 dias, mês seguinte se preciso).
    const dia = emDiasBR(40);
    await page.getByTestId("v2-escolher-data").click();
    const cal = page.getByTestId("v2-calendario");
    await expect(cal).toBeVisible();
    while ((await cal.locator(`[data-dia="${dia}"]`).count()) === 0) await page.getByTestId("v2-calendario-proximo").click();
    await cal.locator(`[data-dia="${dia}"]`).click();
    await expect(cal.locator(`[data-dia="${dia}"]`).locator("xpath=..")).toHaveAttribute("aria-selected", "true");
    await expect.poll(async () => (await gravado(id)).availableFrom, { timeout: 15_000 }).toBe(dia);

    // A janela curta (E137): "até" a 10 dias da partida não cabe 30 dias — aviso junto do calendário, os grupos abrem.
    await page.getByTestId("v2-grupo-ate").locator(":scope > summary").click();
    await page.getByTestId("disponivel-ate").fill(emDiasBR(50).split("-").reverse().join("/"));
    await page.getByTestId("disponivel-ate").blur();
    const aviso = page.getByTestId("janela-curta");
    await expect(aviso).toBeVisible();
    const ordem = await page.evaluate(() => {
      const [c, a, e] = ["v2-calendario", "janela-curta", "v2-estadia"].map((t) => document.querySelector(`[data-testid="${t}"]`)!);
      return !!(c.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING) && !!(a.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(ordem, "calendário → aviso da janela → linha da estadia").toBe(true);
    await expect(page.getByTestId("v2-grupo-prazo")).toHaveAttribute("open", "");

    // "Já está livre": grava hoje e fecha o calendário.
    await page.getByTestId("disponivel-ate").fill("");
    await page.getByTestId("v2-ja-livre").click();
    await expect(page.getByTestId("v2-ja-livre").locator("input")).toBeChecked();
    await expect(page.getByTestId("v2-calendario")).toHaveCount(0);
    await expect.poll(async () => (await gravado(id)).availableFrom, { timeout: 15_000 }).toBe(emDiasBR(0));
    await ctx.close();
  });
});
