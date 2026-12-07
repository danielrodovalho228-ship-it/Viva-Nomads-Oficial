import { test, expect, type Browser, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";
import { prepararRascunho } from "../fixtures/rascunho-cadastro";
import { depoisDoConteudo } from "../fixtures/depois-do-conteudo";
import { PASTA_CAPTURAS, rotaDoPrototipo } from "../../../src/lib/prototipos/cadastro/fixtures";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels } from "../../../src/lib/cadastro-v2/fidelidade";

/*
  t2302 — E1328 (Cadastro v2, etapa D, Passo 6 — Regras): o CONTEÚDO do passo no assistente real comparado com as
  capturas aprovadas do protótipo (docs/capturas/e1328-cadastro-v2/passo-06-{vazio,meio}-{390,1440}.png), 0,5%
  (src/lib/cadastro-v2/fidelidade.ts). A moldura (barra do topo e rodapé) já é a t2281.
  Zona comparada: da pergunta ("Regras da casa", sem linha de ajuda) ao fim do passo (data-testid v2-conteudo): os quatro
  interruptores com a consequência e "Como se entra no imóvel?" com as quatro entradas. Texto EXATO, e o estado de cada
  interruptor e da entrada igual ao do desenho. O "vazio" não grava "Aceita crianças": o desligado é o que nasce (W-3).
  W-1: depois do conteúdo, os opcionais do real em grupos FECHADOS (v2-grupos) e, a seguir, a lista fechada do protótipo.
  O estado "com erro" não entra: o real só o mostra depois de o publicar ser recusado; a frase junto das opções é
  prendida pela renderização (e1328-passo6.render.test.ts) e pela fiação (e1328-etapa-d-passo6.test.ts). "Pendências" tem o mesmo bloco do "vazio".
  A 3.ª e a 4.ª provas: o comportamento — os interruptores e a entrada vão ao rascunho; as condições dos pets só com pets
  ligado; a convivência num grupo fechado, sem repetir o fumo nem as festas; sem entrada, o "Continuar" segue livre.
  As caixas da captura aprovada vêm do próprio protótipo, aberto na mesma largura. Só no laboratório (o assistente pede login).
*/
const SAIDA = "tests/laboratorio/saida/t2302";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2302.${sufixo}@lab.vivanomads.test`, nome: "Passo Seis Fiel", role: "owner" as const };
const ids: Record<string, string> = {};
const LARGURAS = [
  { largura: 390, altura: 844 },
  { largura: 1440, altura: 900 },
] as const;
const ESTADOS = ["meio", "vazio"] as const;
const ESCONDER = "nextjs-portal{display:none !important}";
/** As regras do ensaio (prototipos/cadastro/fixtures.ts), como o assistente real as grava. O "vazio" não diz crianças (W-3). */
const REGRAS_RASCUNHO = {
  meio: { petsOk: true, childrenAllowed: false, smokingAllowed: false },
  vazio: { petsOk: false, smokingAllowed: false },
} as const;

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
/** O texto da zona: a pergunta (o Passo 6 não tem linha de ajuda) e o conteúdo, e o estado de cada controlo. */
const textoDaZona = (pergunta: Locator, conteudo: Locator) =>
  Promise.all([
    pergunta.innerText(),
    conteudo.innerText(),
    conteudo.evaluate((c) =>
      [
        ...Array.from(c.querySelectorAll('[role="switch"]')).map((s) => `${s.getAttribute("aria-label")}: ${s.getAttribute("aria-checked")}`),
        ...Array.from(c.querySelectorAll<HTMLInputElement>('input[type="radio"]')).map((r) => `${r.closest("label")?.textContent?.trim()}: ${r.checked}`),
      ].join("\n"),
    ),
  ]).then((a) =>
    a
      .join("\n")
      .split("\n")
      .filter((l) => l.trim() !== "")
      .join("\n"),
  );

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
  const r = {
    zona: await zona(p.getByTestId("v2-formulario"), pergunta, conteudo),
    texto: await textoDaZona(pergunta, conteudo),
    depois: await depoisDoConteudo(p, '[data-testid="v2-formulario"]'),
  };
  await ctx.close();
  return r;
}

async function abrirPasso6(page: Page, id: string) {
  await page.goto(`/dashboard/imoveis/novo?draft=${id}&etapa=regras`, { waitUntil: "domcontentloaded" });
  await noPasso(page, "regras", 30_000);
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

/** O que o rascunho gravou (draft_data), lido pelo adm() das fixtures. */
async function gravado(id: string): Promise<Record<string, unknown>> {
  const { data, error } = await adm().from("properties").select("draft_data").eq("id", id).single();
  if (error) throw error;
  return (data!.draft_data ?? {}) as Record<string, unknown>;
}

test.describe("t2302 — E1328 etapa D: o Passo 6 do assistente real igual às capturas aprovadas (0,5%)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 300_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.vazio = await prepararRascunho(ids.dono, `Passo 6 t2302 vazio ${sufixo}`, REGRAS_RASCUNHO.vazio, 0);
    ids.meio = await prepararRascunho(ids.dono, `Passo 6 t2302 meio ${sufixo}`, REGRAS_RASCUNHO.meio, 0);
    ids.comportamento = await prepararRascunho(ids.dono, `Passo 6 t2302 comportamento ${sufixo}`, REGRAS_RASCUNHO.vazio, 0);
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
        const nome = `passo-06-${estado}-${largura}.png`;
        const proto = await doPrototipo(browser, rotaDoPrototipo(6, estado), largura, altura);
        await abrirPasso6(page, ids[estado]);
        // O protótipo não tem foco nenhum: o contorno de um foco sai da comparação.
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        await page.evaluate(() => document.fonts.ready);
        // O rodapé fixo sai da frente (a t2281 compara-o); o indicador do Next também.
        const estilo = await page.addStyleTag({ content: `[data-testid="assistente-rodape"]{visibility:hidden !important} ${ESCONDER}` });
        await page.evaluate(() => window.scrollTo(0, 0));
        const pergunta = page.getByTestId("passo-titulo");
        const conteudo = page.getByTestId("v2-conteudo");
        const texto = await textoDaZona(pergunta, conteudo);
        if (texto !== proto.texto) falhas.push(`${estado} a ${largura}: o texto difere\n— real:\n${texto}\n— aprovado:\n${proto.texto}`);
        // W-1: depois do conteúdo, os grupos fechados do real e, a seguir, a lista fechada, na sequência do protótipo.
        const depois = await depoisDoConteudo(page, '[data-testid="novo-coluna-form"]');
        if (proto.depois.fora.length) falhas.push(`${estado} a ${largura}: no protótipo, depois do conteúdo vem ${JSON.stringify(proto.depois)}`);
        if (depois.fora.length) falhas.push(`${estado} a ${largura}: depois do conteúdo do passo há ${depois.fora.join(", ")}, fora da lista fechada (W-1)`);
        const esperado = ["v2-grupos", ...proto.depois.blocos].join(" → ");
        if (depois.blocos.join(" → ") !== esperado) falhas.push(`${estado} a ${largura}: depois do conteúdo vem ${depois.blocos.join(" → ")}, esperado ${esperado} (W-1)`);
        const abertos = await page.locator('[data-testid="v2-grupos"] details[open]').count();
        if (abertos) falhas.push(`${estado} a ${largura}: ${abertos} grupo(s) aberto(s) ao chegar (W-1: nascem fechados)`);
        const z = await zona(page.getByTestId("novo-coluna-form"), pergunta, conteudo);
        const real = await rgba(await page.screenshot({ fullPage: true, animations: "disabled", clip: z, path: `${SAIDA}/${nome}` }));
        await estilo.evaluate((e) => (e as Element).remove());
        const aprov = await rgba(`${PASTA_CAPTURAS}/${nome}`, proto.zona);
        // A zona aprovada ao lado da real, para ver uma diferença.
        await sharp(`${PASTA_CAPTURAS}/${nome}`).extract({ left: proto.zona.x, top: proto.zona.y, width: proto.zona.width, height: proto.zona.height }).toFile(`${SAIDA}/aprovada-${nome}`);
        if (real.largura !== aprov.largura || real.altura !== aprov.altura) {
          falhas.push(`${estado} a ${largura}: zona ${real.largura}×${real.altura} × aprovada ${aprov.largura}×${aprov.altura}`);
          continue;
        }
        const d = diferencaDePixels(real.data, aprov.data, real.largura, real.altura, []);
        test.info().annotations.push({ type: estado, description: `${largura} px: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
        if (d.fracao > TOLERANCIA_FIDELIDADE) falhas.push(`${estado} a ${largura}: difere ${(d.fracao * 100).toFixed(3)}%`);
      }
      await ctx.close();
      expect(falhas, "o conteúdo do Passo 6 real dentro de 0,5% das capturas aprovadas").toEqual([]);
    });
  }

  test("os interruptores e a entrada vão ao rascunho; as condições dos pets só com pets ligado; a convivência num grupo fechado", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
    const id = ids.comportamento;
    await abrirPasso6(page, id);
    // W-3: nada ligado nem escolhido ao chegar; o "Mobiliado" não está no passo (mora no Passo 5).
    for (const nome of ["Aceita pets", "Aceita crianças", "Permite fumar", "Permite festas"]) await expect(page.getByRole("switch", { name: nome })).toHaveAttribute("aria-checked", "false");
    await expect(page.getByTestId("v2-conteudo").getByRole("radio", { checked: true })).toHaveCount(0);
    await expect(page.getByText("Mobiliado e equipado")).toHaveCount(0);
    // As condições dos pets só com "Aceita pets" ligado.
    await expect(page.getByTestId("v2-grupo-pets")).toHaveCount(0);
    await page.getByRole("switch", { name: "Aceita pets" }).click();
    await expect(page.getByTestId("v2-grupo-pets")).toHaveCount(1);
    await page.getByRole("switch", { name: "Aceita crianças" }).click();
    await page.getByRole("switch", { name: "Permite festas" }).click();
    await page.getByTestId("tipo-entrada-fechadura_com_codigo").click();
    await expect(page.getByTestId("senha-trocada")).toBeVisible();
    await expect
      .poll(async () => {
        const d = await gravado(id);
        return [d.petsOk, d.childrenAllowed, d.smokingAllowed, (d.regrasCasa as { festas?: string } | undefined)?.festas, d.tipoEntrada];
      }, { timeout: 15_000 })
      .toEqual([true, true, false, "permitido", "fechadura_com_codigo"]);
    // A convivência num grupo fechado: abre, e o silêncio continua lá; as festas e o fumo não se repetem.
    const conv = page.getByTestId("v2-grupo-convivencia");
    await conv.locator(":scope > summary").click();
    await expect(conv).toHaveAttribute("open", "");
    await expect(conv.getByText("Horário de silêncio", { exact: true }).first()).toBeVisible();
    await expect(conv.getByText("Festas e eventos")).toHaveCount(0);
    await expect(conv.getByText("Fumar no imóvel")).toHaveCount(0);
    await ctx.close();
  });

  test("sem entrada, o 'Continuar' segue livre (a entrada é exigência para publicar, não para navegar)", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
    const id = ids.vazio;
    await abrirPasso6(page, id);
    await expect(page.getByTestId("v2-erro")).toHaveCount(0);
    await page.getByTestId("cadastro-continuar").click();
    await expect(page.getByTestId("passo-titulo")).not.toHaveText("Regras da casa", { timeout: 15_000 });
    await ctx.close();
  });
});
