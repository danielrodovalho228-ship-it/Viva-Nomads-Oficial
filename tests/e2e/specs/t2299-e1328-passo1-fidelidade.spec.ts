import { test, expect, type Browser, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";
import { emDiasBR, prepararRascunho } from "../fixtures/rascunho-cadastro";
import { depoisDoConteudo } from "../fixtures/depois-do-conteudo";
import { PASTA_CAPTURAS, rotaDoPrototipo } from "../../../src/lib/prototipos/cadastro/fixtures";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels } from "../../../src/lib/cadastro-v2/fidelidade";

/*
  t2299 — E1328 (Cadastro v2, etapa D, Passo 1 — Tipo): o CONTEÚDO do passo no assistente real comparado com as
  capturas aprovadas do protótipo (docs/capturas/e1328-cadastro-v2/passo-01-{vazio,meio}-{390,1440}.png), 0,5%
  (src/lib/cadastro-v2/fidelidade.ts). A moldura (barra do topo e rodapé) já é a t2281.
  Zona comparada: da pergunta ("Que tipo de imóvel você vai anunciar?") ao fim do passo (data-testid v2-conteudo) — o
  passo INTEIRO (regra W-1: nada abaixo da zona, fora da comparação): a linha de ajuda, os nove tipos em linhas com a
  foto do acervo, nada escolhido no vazio (W-3), a linha da identidade opcional e os opcionais em grupos fechados (o que
  a publicação vai pedir, começar pela matrícula, importar de outro site, pedir ajuda). Sem zona tapada. Texto EXATO.
  O estado "com erro" não entra: o real diz o erro também na caixa "Para continuar, falta:" (E135), acima da zona; a
  frase e a borda do erro junto da lista são prendidas pela prova de renderização (e1328-passo1.render.test.ts) e o
  comportamento pela 3.ª prova. O estado "pendências" difere só na situação da identidade (em conferência).
  A 3.ª prova: o comportamento — sem tipo, o "Continuar" recusa com a frase aprovada junto da lista; o tipo tocado
  fica gravado no draft_data e o "Continuar" avança; ?ajuda=1 abre o grupo da ajuda.
  As caixas da captura aprovada vêm do próprio protótipo, aberto na mesma largura. Só no laboratório (o assistente pede login).
*/
const SAIDA = "tests/laboratorio/saida/t2299";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2299.${sufixo}@lab.vivanomads.test`, nome: "Passo Um Fiel", role: "owner" as const };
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
/** O texto da zona: a pergunta, a linha de ajuda (o irmão seguinte do h1) e o conteúdo. */
const textoDaZona = (pergunta: Locator, conteudo: Locator) =>
  Promise.all([pergunta.innerText(), pergunta.locator("xpath=following-sibling::p[1]").innerText(), conteudo.innerText()]).then((a) => a.join("\n"));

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

async function abrirPasso1(page: Page, id: string, extra = "") {
  await page.goto(`/dashboard/imoveis/novo?draft=${id}&etapa=tipo${extra}`, { waitUntil: "domcontentloaded" });
  await noPasso(page, "tipo", 30_000);
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

/** O que o rascunho gravou (draft_data), lido pelo adm() das fixtures. */
async function gravado(id: string): Promise<Record<string, unknown>> {
  const { data, error } = await adm().from("properties").select("draft_data").eq("id", id).single();
  if (error) throw error;
  return (data!.draft_data ?? {}) as Record<string, unknown>;
}

test.describe("t2299 — E1328 etapa D: o Passo 1 do assistente real igual às capturas aprovadas (0,5%)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 300_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    // vazio: o rascunho sem tipo (W-3); meio: Apartamento escolhido (o estado "meio" do ensaio).
    ids.vazio = await prepararRascunho(ids.dono, `Passo 1 t2299 vazio ${sufixo}`, { propertyType: "" }, 0);
    ids.meio = await prepararRascunho(ids.dono, `Passo 1 t2299 meio ${sufixo}`, { propertyType: "apartamento" }, 0);
    ids.comportamento = await prepararRascunho(ids.dono, `Passo 1 t2299 comportamento ${sufixo}`, { propertyType: "" }, 0);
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
        const nome = `passo-01-${estado}-${largura}.png`;
        const proto = await doPrototipo(browser, rotaDoPrototipo(1, estado), largura, altura);
        await abrirPasso1(page, ids[estado]);
        // A situação da identidade chega do servidor; a zona espera por ela (o protótipo mostra "não enviada").
        await expect(page.getByTestId("v2-identidade-passo1")).toContainText("Identidade não enviada.", { timeout: 20_000 });
        await page.evaluate(() => document.fonts.ready);
        await page.locator("[data-testid=v2-conteudo] img").evaluateAll((imgs) => Promise.all(imgs.map((i) => (i as HTMLImageElement).decode().catch(() => {}))));
        // O rodapé fixo sai da frente (a t2281 compara-o); o indicador do Next também.
        const estilo = await page.addStyleTag({ content: `[data-testid="assistente-rodape"]{visibility:hidden !important} ${ESCONDER}` });
        await page.evaluate(() => window.scrollTo(0, 0));
        const pergunta = page.getByTestId("passo-titulo");
        const conteudo = page.getByTestId("v2-conteudo");
        const texto = await textoDaZona(pergunta, conteudo);
        if (texto !== proto.texto) falhas.push(`${estado} a ${largura}: o texto difere\n— real:\n${texto}\n— aprovado:\n${proto.texto}`);
        // L3 e L3b (W-1, como na t2295): depois do conteúdo do passo, só a lista fechada, na sequência do protótipo (o
        // Passo 1 não tem "Para publicar, falta:"); nada desenhado fora desses blocos, antes ou depois deles.
        const depois = await depoisDoConteudo(page, '[data-testid="novo-coluna-form"]');
        if (proto.depois.fora.length) falhas.push(`${estado} a ${largura}: no protótipo, depois do conteúdo vem ${JSON.stringify(proto.depois)}`);
        if (depois.fora.length) falhas.push(`${estado} a ${largura}: depois do conteúdo do passo há ${depois.fora.join(", ")}, fora da lista fechada (W-1)`);
        if (depois.blocos.join(" → ") !== proto.depois.blocos.join(" → ")) falhas.push(`${estado} a ${largura}: depois do conteúdo vem ${depois.blocos.join(" → ")}, no protótipo ${proto.depois.blocos.join(" → ")} (W-1)`);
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
      expect(falhas, "o conteúdo do Passo 1 real dentro de 0,5% das capturas aprovadas").toEqual([]);
    });
  }

  test("sem tipo, o 'Continuar' recusa junto da lista; o tipo tocado fica gravado e avança; ?ajuda=1 abre o grupo da ajuda", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
    const id = ids.comportamento;
    await abrirPasso1(page, id);
    // W-3: nenhum tipo marcado; nenhum grupo aberto.
    await expect(page.locator('[data-testid^="v2-tipo-"] input:checked')).toHaveCount(0);
    await expect(page.locator('[data-testid^="v2-grupo-"][open]')).toHaveCount(0);
    // Sem tipo: o "Continuar" não sai do passo e a frase aprovada fica junto da lista.
    await page.getByTestId("cadastro-continuar").click();
    await expect(page.getByTestId("v2-conteudo").getByTestId("v2-erro")).toHaveText("Escolha um tipo para continuar.");
    await expect(page.getByRole("group", { name: "Tipo do imóvel" })).toHaveAttribute("aria-describedby", "tipo-erro");
    await expect(page.getByTestId("passo-titulo")).toHaveText("Que tipo de imóvel você vai anunciar?");
    // O tipo tocado: marcado, gravado no rascunho, o erro sai; o "Continuar" avança às Fotos.
    await page.getByTestId("v2-tipo-casa").click();
    await expect(page.getByTestId("v2-tipo-casa").locator("input")).toBeChecked();
    await expect(page.getByTestId("v2-conteudo").getByTestId("v2-erro")).toHaveCount(0);
    await expect.poll(async () => (await gravado(id)).propertyType, { timeout: 15_000 }).toBe("casa");
    await page.getByTestId("cadastro-continuar").click();
    await noPasso(page, "fotos", 20_000);
    // P1: quem chega por "Pedir ajuda para publicar" (?ajuda=1) encontra o grupo da ajuda aberto.
    await abrirPasso1(page, id, "&ajuda=1");
    await expect(page.getByTestId("v2-grupo-ajuda")).toHaveAttribute("open", "");
    await expect(page.getByTestId("v2-grupo-importar")).not.toHaveAttribute("open", "");
    await ctx.close();
  });
});
