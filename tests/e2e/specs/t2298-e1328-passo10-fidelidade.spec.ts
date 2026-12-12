import { test, expect, type Browser, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";
import { prepararRascunho } from "../fixtures/rascunho-cadastro";
import { depoisDoConteudo } from "../fixtures/depois-do-conteudo";
import { PASTA_CAPTURAS, rotaDoPrototipo } from "../../../src/lib/prototipos/cadastro/fixtures";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels } from "../../../src/lib/cadastro-v2/fidelidade";
import { REVISAO } from "../../../src/lib/prototipos/cadastro/textos";

/*
  t2298 — E1328 (Cadastro v2, etapa D, Passo 10 — Revisão): o assistente real comparado com as capturas aprovadas do
  protótipo (docs/capturas/e1328-cadastro-v2/passo-10-meio-{390,1440}.png), 0,5% (src/lib/cadastro-v2/fidelidade.ts).
  Decisão do coordenador de 06/12: a lista vem da função única (pendenciasParaPublicar) e o protótipo desenha o que ela
  devolve; o documento e o aceite resolvem-se no "Antes de publicar", depois das declarações; a prévia lateral é a prévia
  inteira (sem segunda prévia dentro da página).
  A lista depende dos fatos de cada rascunho (o do ensaio não é o do laboratório): ela é provada pela FUNÇÃO (node:
  e1328-passo10-lista-unica.test.ts e e1328-prototipo-travas.test.ts). Aqui, BLOCO A BLOCO, com a caixa de cada um nas
  duas páginas: a identidade, "Quem opera o imóvel?", as declarações (com a convenção: apartamento), o "Antes de
  publicar" (documento e aceite) e os opcionais em grupos fechados — cada um dentro de 0,5% e com o texto EXATO. Da
  lista, a forma: o título conta os itens desenhados, um grupo por passo com pendência, na ordem; e a ordem dos blocos.
  W-1: depois do conteúdo do passo, só a lista fechada (o "Ver prévia" no telemóvel), como no protótipo; no computador,
  a prévia lateral à vista e nenhuma prévia dentro do passo.
  A 3.ª prova: o comportamento — o aceite marcado sai da lista ("Aceite do termo da IA") e fica gravado no rascunho; o
  "Resolver" de um passo leva a ele. As caixas aprovadas vêm do próprio protótipo, aberto na mesma largura.
  Só no laboratório (o assistente pede login).
*/
const SAIDA = "tests/laboratorio/saida/t2298";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2298.${sufixo}@lab.vivanomads.test`, nome: "Passo Dez Fiel", role: "owner" as const };
const ids: Record<string, string> = {};
const LARGURAS = [
  { largura: 390, altura: 844 },
  { largura: 1440, altura: 900 },
] as const;
const ESCONDER = "nextjs-portal{display:none !important}";
/** Os blocos comparados, na ordem do desenho aprovado. */
const BLOCOS = ["v2-identidade-revisao", "v2-revisao-operacao", "v2-revisao-declaracoes", "v2-revisao-antes", "v2-grupos"] as const;

type Caixa = { x: number; y: number; width: number; height: number };
const caixaNaPagina = (l: Locator) =>
  l.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), width: Math.round(r.width), height: Math.round(r.height) };
  });

async function rgba(png: Buffer | string, recorte?: Caixa) {
  let img = sharp(png);
  if (recorte) img = img.extract({ left: recorte.x, top: recorte.y, width: recorte.width, height: recorte.height });
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), largura: info.width, altura: info.height };
}

/** O que se mede de uma página (protótipo ou real): a caixa e o texto de cada bloco, a forma da lista e a ordem. */
async function medir(p: Page, coluna: string) {
  const blocos: Record<string, { caixa: Caixa; texto: string }> = {};
  for (const b of BLOCOS) {
    const l = p.getByTestId("v2-conteudo").getByTestId(b);
    await expect(l, b).toBeVisible();
    blocos[b] = { caixa: await caixaNaPagina(l), texto: await l.innerText() };
  }
  const falta = p.getByTestId("v2-revisao-falta");
  const lista = {
    titulo: await falta.locator("h2").innerText(),
    grupos: await falta.locator('[data-testid^="v2-revisao-passo-"]').evaluateAll((ls) => ls.map((l) => Number(l.getAttribute("data-testid")!.split("-").pop()))),
    itens: await falta.locator('[data-testid^="v2-revisao-passo-"] ul li').count(),
  };
  const ordem = await p.evaluate((ts) => ts.map((t) => document.querySelector(`[data-testid="v2-conteudo"] [data-testid="${t}"]`)?.getBoundingClientRect().top ?? -1), ["v2-revisao-falta", ...BLOCOS]);
  return { blocos, lista, ordem, depois: await depoisDoConteudo(p, coluna) };
}

/** O protótipo, aberto como na t2269 (relógio fixo, rodapé no fim do documento). */
async function doPrototipo(browser: Browser, largura: number, altura: number) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, storageState: { cookies: [], origins: [] } });
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date("2026-12-04T12:00:00-03:00"));
  await p.goto(rotaDoPrototipo(10, "meio"));
  await expect(p.getByTestId("v2-moldura")).toBeVisible({ timeout: 30_000 });
  await p.evaluate(() => document.fonts.ready);
  await p.addStyleTag({ content: `[data-testid="v2-rodape"]{position:absolute !important} ${ESCONDER}` });
  const r = await medir(p, '[data-testid="v2-formulario"]');
  await ctx.close();
  return r;
}

async function abrirPasso10(page: Page, id: string) {
  await page.goto(`/dashboard/imoveis/novo?draft=${id}&etapa=revisao`, { waitUntil: "domcontentloaded" });
  await noPasso(page, "revisao", 30_000);
  await expect(page.getByTestId("v2-revisao-antes")).toBeVisible({ timeout: 30_000 });
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  // A situação da identidade chega do servidor: espera o título sair do "Identidade" provisório.
  await expect(page.getByTestId("v2-identidade-revisao").locator("h2")).not.toHaveText("Identidade", { timeout: 15_000 });
}

/** O que o rascunho gravou (draft_data), lido pelo adm() das fixtures. */
async function gravado(id: string): Promise<Record<string, unknown>> {
  const { data, error } = await adm().from("properties").select("draft_data").eq("id", id).single();
  if (error) throw error;
  return (data!.draft_data ?? {}) as Record<string, unknown>;
}

test.describe("t2298 — E1328 etapa D: o Passo 10 do assistente real igual às capturas aprovadas (0,5%)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 300_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    // Como o "meio" do ensaio: apartamento (em condomínio: a convenção aparece), o endereço do ensaio, 5 fotos, sem
    // descrição, nenhuma declaração respondida e o documento por enviar (o imóvel pronto do laboratório traz a
    // qualificação aprovada: sai, para o rascunho nascer como o do ensaio — W-3).
    const endereco = { cep: "38408-100", street: "Rua Rio Grande do Norte", numero: "1200", complemento: "Apto 302", neighborhood: "Santa Mônica", city: "Uberlândia", uf: "MG" };
    for (const caso of ["fiel", "comportamento"]) {
      ids[caso] = await prepararRascunho(ids.dono, `Passo 10 t2298 ${caso} ${sufixo}`, { propertyType: "apartamento", ...endereco }, 5);
      const { error } = await adm().from("qualification_checklists").delete().eq("property_id", ids[caso]);
      if (error) throw error;
    }
    mkdirSync(SAIDA, { recursive: true });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const { largura, altura } of LARGURAS) {
    test(`${largura} px — bloco a bloco, a lista e a ordem (W-1)`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: largura, height: altura } });
      const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
      const falhas: string[] = [];
      const proto = await doPrototipo(browser, largura, altura);
      await abrirPasso10(page, ids.fiel);
      await page.evaluate(() => document.fonts.ready);
      const estilo = await page.addStyleTag({ content: `[data-testid="assistente-rodape"]{visibility:hidden !important} ${ESCONDER}` });
      await page.evaluate(() => window.scrollTo(0, 0));
      const real = await medir(page, '[data-testid="novo-coluna-form"]');

      // A lista: o título conta os itens desenhados; um grupo por passo com pendência, na ordem dos passos; o 10 está lá
      // (o documento, as declarações, o aceite e quem opera ainda faltam neste rascunho).
      for (const [nome, m] of [["real", real], ["protótipo", proto]] as const) {
        if (m.lista.titulo !== REVISAO.falta(m.lista.itens)) falhas.push(`${nome}: o título "${m.lista.titulo}" não conta os ${m.lista.itens} itens desenhados`);
        if (m.lista.grupos.join() !== [...m.lista.grupos].sort((a, b) => a - b).join()) falhas.push(`${nome}: os grupos fora de ordem ${m.lista.grupos.join()}`);
        if (m.lista.grupos.at(-1) !== 10) falhas.push(`${nome}: o Passo 10 não está na lista (${m.lista.grupos.join()})`);
      }
      // A ordem dos blocos: lista → identidade → quem opera → declarações → antes de publicar → grupos.
      for (const [nome, m] of [["real", real], ["protótipo", proto]] as const) {
        if (m.ordem.some((y) => y < 0) || m.ordem.join() !== [...m.ordem].sort((a, b) => a - b).join()) falhas.push(`${nome}: a ordem dos blocos ${JSON.stringify(m.ordem)}`);
      }
      // W-1: depois do conteúdo, a mesma lista fechada do protótipo e nada fora dela.
      if (proto.depois.fora.length) falhas.push(`no protótipo, depois do conteúdo vem ${JSON.stringify(proto.depois)}`);
      if (real.depois.fora.length) falhas.push(`depois do conteúdo do passo há ${real.depois.fora.join(", ")}, fora da lista fechada (W-1)`);
      if (real.depois.blocos.join(" → ") !== proto.depois.blocos.join(" → ")) falhas.push(`depois do conteúdo vem ${real.depois.blocos.join(" → ")}, no protótipo ${proto.depois.blocos.join(" → ")} (W-1)`);
      // Decisão (b): a prévia lateral é a prévia inteira — à vista no computador, nenhuma dentro do passo.
      await expect(page.getByTestId("etapa-revisar").locator('[data-testid^="previa-"], [data-testid="revisao-cartao"]')).toHaveCount(0);
      if (largura >= 1024) await expect(page.getByTestId("novo-resumo").getByTestId("previa-titulo")).toBeVisible();

      // Bloco a bloco: o texto exato e os píxeis dentro de 0,5%.
      const tela = await page.screenshot({ fullPage: true, animations: "disabled", path: `${SAIDA}/passo-10-meio-${largura}.png` });
      await estilo.evaluate((e) => (e as Element).remove());
      for (const b of BLOCOS) {
        if (real.blocos[b].texto !== proto.blocos[b].texto) falhas.push(`${b} a ${largura}: o texto difere\n— real:\n${real.blocos[b].texto}\n— aprovado:\n${proto.blocos[b].texto}`);
        const r = await rgba(tela, real.blocos[b].caixa);
        const a = await rgba(`${PASTA_CAPTURAS}/passo-10-meio-${largura}.png`, proto.blocos[b].caixa);
        if (r.largura !== a.largura || r.altura !== a.altura) {
          falhas.push(`${b} a ${largura}: caixa ${r.largura}×${r.altura} × aprovada ${a.largura}×${a.altura}`);
          continue;
        }
        const d = diferencaDePixels(r.data, a.data, r.largura, r.altura, []);
        test.info().annotations.push({ type: b, description: `${largura} px: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
        if (d.fracao > TOLERANCIA_FIDELIDADE) falhas.push(`${b} a ${largura}: difere ${(d.fracao * 100).toFixed(3)}%`);
      }
      await ctx.close();
      expect(falhas, "o Passo 10 real dentro de 0,5% das capturas aprovadas, bloco a bloco").toEqual([]);
    });
  }

  test("o aceite marcado sai da lista e fica gravado; o 'Resolver' leva ao passo", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
    const id = ids.comportamento;
    await abrirPasso10(page, id);
    const passo10 = page.getByTestId("v2-revisao-passo-10");
    const titulo = page.getByTestId("v2-revisao-falta").locator("h2");
    // W-3: o aceite nasce por marcar e está na lista, no Passo 10.
    await expect(page.getByTestId("aceite-ia").getByRole("checkbox")).toHaveAttribute("aria-checked", "false");
    // Asserção alterada (etapa 10: um "Resolver" por item, 11/12): o texto do item mora no <span> da linha, ao lado do Resolver.
    await expect(passo10.locator("li > span", { hasText: /^Aceite do termo da IA$/ })).toHaveCount(1);
    const antes = await titulo.innerText();
    await page.getByTestId("aceite-ia").getByRole("checkbox").click();
    // Asserção alterada (etapa 10: um "Resolver" por item, 11/12): o texto do item mora no <span> da linha, ao lado do Resolver.
    await expect(passo10.locator("li > span", { hasText: /^Aceite do termo da IA$/ })).toHaveCount(0);
    const n = Number(/\d+/.exec(antes)![0]);
    await expect(titulo).toHaveText(REVISAO.falta(n - 1));
    await expect.poll(async () => ((await gravado(id)).aceiteIa as { marcado?: boolean } | null)?.marcado, { timeout: 15_000 }).toBe(true);
    // As fotos (5 de 8) faltam: a frase da função e o "Resolver" leva ao Passo 2.
    await expect(page.getByTestId("v2-revisao-passo-2")).toContainText("Mais 3 fotos (mínimo 8)");
    await page.getByTestId("conferencia-resolver-fotos").click();
    await noPasso(page, "fotos", 15_000);
    await ctx.close();
  });
});
