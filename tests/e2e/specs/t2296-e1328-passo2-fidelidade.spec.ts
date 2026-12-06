import { test, expect, type Browser, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";
import { prepararRascunho } from "../fixtures/rascunho-cadastro";
import { depoisDoConteudo } from "../fixtures/depois-do-conteudo";
import { FOTOS_ENSAIO, PASTA_CAPTURAS, rotaDoPrototipo } from "../../../src/lib/prototipos/cadastro/fixtures";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels } from "../../../src/lib/cadastro-v2/fidelidade";

/*
  t2296 — E1328 (Cadastro v2, etapa D, Passo 2 — Fotos): o CONTEÚDO do passo no assistente real comparado com as capturas
  aprovadas do protótipo (docs/capturas/e1328-cadastro-v2/passo-02-{vazio,meio}-{390,1440}.png), 0,5%
  (src/lib/cadastro-v2/fidelidade.ts). A moldura (barra do topo e rodapé) já é a t2281.
  Zona comparada: da pergunta ("Fotos do imóvel") ao fim do passo (data-testid v2-conteudo) — o passo INTEIRO (coordenador,
  06/12, regra W-1: nada abaixo da zona, fora da comparação): o contador "N de 8 mínimas", a grelha com a capa, o botão
  "Adicionar fotos", o par de exemplo e os opcionais em grupos fechados (o que achamos nas fotos, dicas, fotógrafo, vídeo,
  a leitura das fotos). Sem zona tapada: não há "Guardado há…" nem mapa na zona. O texto da zona é EXATO.
  O rascunho "meio" é o do ensaio (src/lib/prototipos/cadastro/fixtures.ts): as 5 primeiras fotos do acervo (FOTOS_ENSAIO).
  O "vazio": nenhuma foto. O estado "com erro" não entra: a frase do protótipo fala de 20 MB e o envio real recusa acima
  de 8 MB (Dúvida do PR do Passo 2); a frase real é prendida pela prova de renderização (e1328-passo2.render.test.ts).
  A 3.ª prova: em repouso, nenhuma ação de foto; tocar numa foto abre as ações; "Fechar" volta ao desenho aprovado.
  As caixas da captura aprovada vêm do próprio protótipo, aberto na mesma largura. Só no laboratório (o assistente pede login).
*/
const SAIDA = "tests/laboratorio/saida/t2296";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2296.${sufixo}@lab.vivanomads.test`, nome: "Passo Dois Fiel", role: "owner" as const };
const ids: Record<string, string> = {};
const LARGURAS = [
  { largura: 390, altura: 844 },
  { largura: 1440, altura: 900 },
] as const;
const ESTADOS = [
  { estado: "meio", fotos: 5 },
  { estado: "vazio", fotos: 0 },
] as const;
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
/** O texto da zona: a pergunta, a linha de ajuda e o conteúdo. */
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
  await p.waitForFunction(() => [...document.images].every((i) => i.complete));
  await p.addStyleTag({ content: `[data-testid="v2-rodape"]{position:absolute !important} ${ESCONDER}` });
  const pergunta = p.getByTestId("v2-pergunta");
  const conteudo = p.getByTestId("v2-conteudo");
  const r = { zona: await zona(p.getByTestId("v2-formulario"), pergunta, conteudo), texto: await textoDaZona(pergunta, conteudo), depois: await depoisDoConteudo(p, '[data-testid="v2-formulario"]') };
  await ctx.close();
  return r;
}

/** As fotos do ensaio no rascunho do laboratório (o mesmo formato do envio; a URL é a do acervo, como no protótipo). */
async function comFotosDoEnsaio(id: string, n: number) {
  const fotos = FOTOS_ENSAIO.slice(0, n).map((url, i) => ({ id: `ensaio-${i}`, url, name: "", path: null, demo: false }));
  const { data, error } = await adm().from("properties").select("draft_data").eq("id", id).single();
  if (error) throw error;
  const { error: e1 } = await adm()
    .from("properties")
    .update({ draft_data: { ...(data!.draft_data as Record<string, unknown>), photos: fotos } })
    .eq("id", id);
  if (e1) throw e1;
  const { error: e2 } = await adm().from("property_photos").delete().eq("property_id", id);
  if (e2) throw e2;
  if (fotos.length) {
    const { error: e3 } = await adm().from("property_photos").insert(fotos.map((f, i) => ({ property_id: id, url: f.url, sort_order: i })));
    if (e3) throw e3;
  }
}

async function abrirPasso2(page: Page, id: string) {
  await page.goto(`/dashboard/imoveis/novo?draft=${id}&etapa=fotos`, { waitUntil: "domcontentloaded" });
  await noPasso(page, "fotos", 30_000);
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

test.describe("t2296 — E1328 etapa D: o Passo 2 do assistente real igual às capturas aprovadas (0,5%)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 300_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    for (const { estado, fotos } of ESTADOS) {
      ids[estado] = await prepararRascunho(ids.dono, `Passo 2 t2296 ${estado} ${sufixo}`, { propertyType: "apartamento" }, 0);
      await comFotosDoEnsaio(ids[estado], fotos);
    }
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
      for (const { estado, fotos } of ESTADOS) {
        const nome = `passo-02-${estado}-${largura}.png`;
        const proto = await doPrototipo(browser, rotaDoPrototipo(2, estado), largura, altura);
        await abrirPasso2(page, ids[estado]);
        await expect(page.getByTestId("v2-fotos-grelha").locator("img")).toHaveCount(fotos, { timeout: 20_000 });
        await page.evaluate(() => document.fonts.ready);
        // As imagens da zona (as fotos e o par de exemplo); as dos grupos fechados e da prévia são preguiçosas e ficam fora.
        await page.waitForFunction(() =>
          [...document.querySelectorAll<HTMLImageElement>('[data-testid="v2-conteudo"] img')].filter((i) => !i.closest("details:not([open])")).every((i) => i.complete && i.naturalWidth > 0),
        );
        // O rodapé fixo sai da frente (a t2281 compara-o); o indicador do Next também.
        const estilo = await page.addStyleTag({ content: `[data-testid="assistente-rodape"]{visibility:hidden !important} ${ESCONDER}` });
        await page.evaluate(() => window.scrollTo(0, 0));
        const pergunta = page.getByTestId("passo-titulo");
        const conteudo = page.getByTestId("v2-conteudo");
        const texto = await textoDaZona(pergunta, conteudo);
        if (texto !== proto.texto) falhas.push(`${estado} a ${largura}: o texto difere\n— real:\n${texto}\n— aprovado:\n${proto.texto}`);
        // W-1 (L3/L3b da Pista 3, ORDEM-DUET-2034): depois do conteúdo do passo, fora da comparação, só a lista fechada
        // (o rodapé do passo e o "Ver prévia"), na sequência do protótipo; nada desenhado fora desses blocos.
        const depois = await depoisDoConteudo(page, '[data-testid="novo-coluna-form"]');
        if (proto.depois.fora.length) falhas.push(`${estado} a ${largura}: no protótipo, depois do conteúdo há ${proto.depois.fora.join(", ")}`);
        if (depois.fora.length) falhas.push(`${estado} a ${largura}: depois do conteúdo do passo há ${depois.fora.join(", ")}, fora da lista fechada (W-1)`);
        if (depois.blocos.join(" → ") !== proto.depois.blocos.join(" → ")) falhas.push(`${estado} a ${largura}: depois do conteúdo vem ${depois.blocos.join(" → ") || "nada"}, no protótipo ${proto.depois.blocos.join(" → ") || "nada"} (W-1)`);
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
      expect(falhas, "o conteúdo do Passo 2 real dentro de 0,5% das capturas aprovadas").toEqual([]);
    });
  }

  test("as ações de uma foto só depois de a tocar; 'Fechar' volta ao desenho aprovado", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
    await abrirPasso2(page, ids.meio);
    await expect(page.getByTestId("v2-fotos-grelha").locator("img")).toHaveCount(5, { timeout: 20_000 });
    await expect(page.getByTestId("foto-acoes")).toHaveCount(0);
    await page.getByTestId("v2-foto-tocar-3").click();
    await expect(page.getByTestId("v2-foto-tocar-3")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("foto-usar-como-capa")).toBeVisible();
    await expect(page.getByTestId("foto-remover")).toBeVisible();
    await page.getByTestId("foto-fechar").click();
    await expect(page.getByTestId("foto-acoes")).toHaveCount(0);
    await expect(page.locator('[data-testid^="v2-foto-tocar-"][aria-pressed="true"]')).toHaveCount(0);
    await ctx.close();
  });
});
