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
  t2303 — E1328 (Cadastro v2, etapa D, Passo 7 — Título e descrição): o CONTEÚDO do passo no assistente real comparado com
  as capturas aprovadas do protótipo (docs/capturas/e1328-cadastro-v2/passo-07-{vazio,meio,pendencias,erro}-{390,1440}.png), 0,5%
  (src/lib/cadastro-v2/fidelidade.ts). A moldura (barra do topo e rodapé) já é a t2281.
  Zona comparada: da pergunta ("Título e descrição", com a linha de ajuda) ao fim do passo (data-testid v2-conteudo): o
  título e a descrição com o contador, e a "Sugestão" de título com "Editar e usar". Texto EXATO, também o escrito em cada
  campo. O real pede a sugestão ao chegar, com tipo (E148-A e a decisão abaixo); aqui o pedido à IA responde, por
  page.route, o título sugerido do protótipo, e cada estado parte do seu rascunho (e do que o dono escreve no passo).
  W-1: depois do conteúdo, a sugestão de descrição num grupo FECHADO (v2-grupos) e, a seguir, a lista fechada do protótipo.
  DECISÃO do Gerente (dúvida e, #4442): os 4 estados das capturas entram — vazio, meio, pendências e erro. A Sugestão de
  título aparece no meio, nas pendências e no erro TAMBÉM com os campos escritos (o real pede-a ao entrar sempre que há
  tipo); no vazio o protótipo não tem tipo, e o real sem tipo também não a mostra. O erro segue a captura: a frase junto
  do campo e SEM a caixa "Para continuar, falta:" (a lista do que falta vive no Passo 10 e na Revisão).
  A 3.ª e a 4.ª provas: o comportamento — "Editar e usar" põe o título sugerido no campo, cortado em 60, e vai ao rascunho;
  "Usar esta sugestão", no grupo fechado, só preenche a descrição vazia; a descrição curta recusa o "Continuar" com a
  frase aprovada junto do campo.
  As caixas da captura aprovada vêm do próprio protótipo, aberto na mesma largura. Só no laboratório (o assistente pede login).
*/
const SAIDA = "tests/laboratorio/saida/t2303";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2303.${sufixo}@lab.vivanomads.test`, nome: "Passo Sete Fiel", role: "owner" as const };
const ids: Record<string, string> = {};
const LARGURAS = [
  { largura: 390, altura: 844 },
  { largura: 1440, altura: 900 },
] as const;
const ESCONDER = "nextjs-portal{display:none !important}";
/** O título do ensaio (prototipos/cadastro/fixtures.ts, MEIO) e o título que o protótipo sugere para ele. */
const TITULO_ENSAIO = "Apartamento mobiliado perto da UFU";
const SUGESTAO_TITULO = "Apartamento mobiliado no Santa Mônica, com 2 quartos e mesa de trabalho";
const SUGESTAO_DESCRICAO =
  "Apartamento mobiliado com dois quartos, mesa de trabalho e internet de fibra, a dez minutos a pé do campus Santa Mônica da UFU.";
/** O imóvel do ensaio (apartamento de 2 quartos no Santa Mônica), com título e descrição vazios: o real pede a sugestão
 *  ao chegar (E148-A). O tipo é o do título do ensaio — com outro, o aviso de consistência do título (F17) entraria. */
const VAZIO = { propertyType: "Apartamento", bedrooms: "2", neighborhood: "Santa Mônica", title: "", description: "" };
/** A descrição das pendências (prototipos/cadastro/fixtures.ts, COMPLETO_MENOS_PENDENCIAS) e a curta do erro (EtapaTitulo). */
const DESCRICAO_PENDENCIAS =
  "Dois quartos com cama de casal e duas de solteiro, sala com mesa de trabalho e internet de fibra. A dez minutos a pé do campus Santa Mônica da UFU.";
const DESCRICAO_CURTA = "Apartamento perto da UFU.";
/** Os 4 estados das capturas: o rascunho de cada um e o que o dono faz no passo para chegar à captura. */
const ESTADOS = [
  { estado: "vazio", rascunho: { ...VAZIO, propertyType: "" }, sugestao: false },
  { estado: "meio", rascunho: VAZIO, sugestao: true, titulo: TITULO_ENSAIO },
  { estado: "pendencias", rascunho: { ...VAZIO, title: TITULO_ENSAIO, description: DESCRICAO_PENDENCIAS }, sugestao: true },
  { estado: "erro", rascunho: { ...VAZIO, title: TITULO_ENSAIO }, sugestao: true, descricao: DESCRICAO_CURTA, continuar: true },
] as const;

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
/** O texto da zona: a pergunta, a linha de ajuda (o irmão seguinte do h1), o conteúdo e o que está escrito em cada campo. */
const textoDaZona = (pergunta: Locator, conteudo: Locator) =>
  Promise.all([
    pergunta.innerText(),
    pergunta.locator("xpath=following-sibling::p[1]").innerText(),
    conteudo.innerText(),
    conteudo.evaluate((c) =>
      Array.from(c.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea"))
        .map((e) => `${e.id}: «${e.value}»`)
        .join("\n"),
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

async function abrirPasso7(page: Page, id: string, comSugestao = true) {
  // O pedido à IA responde o texto do ensaio (sem gastar a quota, sempre o mesmo).
  await page.route("**/api/ai/anuncio", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ titulo: SUGESTAO_TITULO, descricao: SUGESTAO_DESCRICAO }) }));
  await page.goto(`/dashboard/imoveis/novo?draft=${id}&etapa=descricao`, { waitUntil: "domcontentloaded" });
  await noPasso(page, "descricao", 30_000);
  if (comSugestao) await expect(page.getByTestId("v2-sugestao-ia")).toBeVisible({ timeout: 20_000 });
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

/** O que o rascunho gravou (draft_data), lido pelo adm() das fixtures. */
async function gravado(id: string): Promise<Record<string, unknown>> {
  const { data, error } = await adm().from("properties").select("draft_data").eq("id", id).single();
  if (error) throw error;
  return (data!.draft_data ?? {}) as Record<string, unknown>;
}

test.describe("t2303 — E1328 etapa D: o Passo 7 do assistente real igual às capturas aprovadas (0,5%)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 300_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    for (const e of ESTADOS) for (const { largura } of LARGURAS) ids[`${e.estado}${largura}`] = await prepararRascunho(ids.dono, `Passo 7 t2303 ${e.estado} ${largura} ${sufixo}`, e.rascunho, 0);
    for (const k of ["usar", "erro"]) ids[k] = await prepararRascunho(ids.dono, `Passo 7 t2303 ${k} ${sufixo}`, VAZIO, 0);
    mkdirSync(SAIDA, { recursive: true });
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const e of ESTADOS)
  for (const { largura, altura } of LARGURAS) {
    test(`${largura} px — ${e.estado}${e.sugestao ? ", com a sugestão de título" : ", sem sugestão (sem tipo)"}`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: largura, height: altura } });
      const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
      const falhas: string[] = [];
      const nome = `passo-07-${e.estado}-${largura}.png`;
      const proto = await doPrototipo(browser, rotaDoPrototipo(7, e.estado), largura, altura);
      await abrirPasso7(page, ids[`${e.estado}${largura}`], e.sugestao);
      if ("titulo" in e) await page.getByTestId("cadastro-titulo").fill(e.titulo);
      if ("descricao" in e) await page.getByTestId("cadastro-descricao").fill(e.descricao);
      if ("continuar" in e) {
        await page.getByTestId("cadastro-continuar").click();
        await expect(page.getByTestId("v2-conteudo").getByTestId("v2-erro")).toBeVisible();
        await expect(page.getByTestId("passo-erros"), "o erro do Passo 7 sem a caixa (DECISÃO do Gerente)").toHaveCount(0);
      }
      await expect(page.getByTestId("v2-sugestao-ia")).toHaveCount(e.sugestao ? 1 : 0);
      // O protótipo não tem foco nenhum: o contorno de um foco sai da comparação.
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.evaluate(() => document.fonts.ready);
      // O rodapé fixo sai da frente (a t2281 compara-o); o indicador do Next também.
      const estilo = await page.addStyleTag({ content: `[data-testid="assistente-rodape"]{visibility:hidden !important} ${ESCONDER}` });
      await page.evaluate(() => window.scrollTo(0, 0));
      const pergunta = page.getByTestId("passo-titulo");
      const conteudo = page.getByTestId("v2-conteudo");
      const texto = await textoDaZona(pergunta, conteudo);
      if (texto !== proto.texto) falhas.push(`${e.estado} a ${largura}: o texto difere\n— real:\n${texto}\n— aprovado:\n${proto.texto}`);
      // W-1: depois do conteúdo, o grupo fechado do real e, a seguir, a lista fechada, na sequência do protótipo.
      const depois = await depoisDoConteudo(page, '[data-testid="novo-coluna-form"]');
      if (proto.depois.fora.length) falhas.push(`${e.estado} a ${largura}: no protótipo, depois do conteúdo vem ${JSON.stringify(proto.depois)}`);
      if (depois.fora.length) falhas.push(`${e.estado} a ${largura}: depois do conteúdo do passo há ${depois.fora.join(", ")}, fora da lista fechada (W-1)`);
      const esperado = ["v2-grupos", ...proto.depois.blocos].join(" → ");
      if (depois.blocos.join(" → ") !== esperado) falhas.push(`${e.estado} a ${largura}: depois do conteúdo vem ${depois.blocos.join(" → ")}, esperado ${esperado} (W-1)`);
      const abertos = await page.locator('[data-testid="v2-grupos"] details[open]').count();
      if (abertos) falhas.push(`${e.estado} a ${largura}: ${abertos} grupo(s) aberto(s) ao chegar (W-1: nascem fechados)`);
      const z = await zona(page.getByTestId("novo-coluna-form"), pergunta, conteudo);
      const real = await rgba(await page.screenshot({ fullPage: true, animations: "disabled", clip: z, path: `${SAIDA}/${nome}` }));
      await estilo.evaluate((e) => (e as Element).remove());
      const aprov = await rgba(`${PASTA_CAPTURAS}/${nome}`, proto.zona);
      // A zona aprovada ao lado da real, para ver uma diferença.
      await sharp(`${PASTA_CAPTURAS}/${nome}`).extract({ left: proto.zona.x, top: proto.zona.y, width: proto.zona.width, height: proto.zona.height }).toFile(`${SAIDA}/aprovada-${nome}`);
      if (real.largura !== aprov.largura || real.altura !== aprov.altura) {
        falhas.push(`${e.estado} a ${largura}: zona ${real.largura}×${real.altura} × aprovada ${aprov.largura}×${aprov.altura}`);
      } else {
        const d = diferencaDePixels(real.data, aprov.data, real.largura, real.altura, []);
        test.info().annotations.push({ type: e.estado, description: `${largura} px: ${(d.fracao * 100).toFixed(3)}% (${d.diferentes} de ${d.comparados})` });
        if (d.fracao > TOLERANCIA_FIDELIDADE) falhas.push(`${e.estado} a ${largura}: difere ${(d.fracao * 100).toFixed(3)}%`);
      }
      await ctx.close();
      expect(falhas, "o conteúdo do Passo 7 real dentro de 0,5% das capturas aprovadas").toEqual([]);
    });
  }

  test("'Editar e usar' põe o título sugerido no campo (cortado em 60); 'Usar esta sugestão' só preenche a descrição", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
    const id = ids.usar;
    await abrirPasso7(page, id);
    // E613: a sugestão não entra sozinha — os campos continuam vazios até o clique do dono.
    await expect(page.getByTestId("cadastro-titulo")).toHaveValue("");
    await expect(page.getByTestId("cadastro-descricao")).toHaveValue("");
    await page.getByTestId("v2-sugestao-usar").click();
    await expect(page.getByTestId("cadastro-titulo")).toHaveValue(SUGESTAO_TITULO.slice(0, 60));
    await expect(page.getByTestId("v2-sugestao-ia")).toHaveCount(0);
    await expect(page.getByTestId("cadastro-descricao")).toHaveValue("");
    // A sugestão de descrição mora num grupo fechado; abre, e "Usar esta sugestão" preenche só a descrição.
    const grupo = page.getByTestId("v2-grupo-sugestao-descricao");
    await expect(grupo).not.toHaveAttribute("open", "");
    await grupo.locator(":scope > summary").click();
    await expect(grupo.getByTestId("sugestao-descricao")).toHaveText(SUGESTAO_DESCRICAO);
    await grupo.getByTestId("sugestao-usar").click();
    await expect(page.getByTestId("cadastro-descricao")).toHaveValue(SUGESTAO_DESCRICAO);
    await expect(page.getByTestId("cadastro-titulo")).toHaveValue(SUGESTAO_TITULO.slice(0, 60));
    await expect(grupo).toHaveCount(0);
    await expect.poll(async () => { const d = await gravado(id); return [d.title, d.description]; }, { timeout: 15_000 }).toEqual([SUGESTAO_TITULO.slice(0, 60), SUGESTAO_DESCRICAO]);
    await ctx.close();
  });

  test("a descrição curta recusa o 'Continuar' com a frase aprovada junto do campo", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
    await abrirPasso7(page, ids.erro);
    await page.getByTestId("cadastro-titulo").fill(TITULO_ENSAIO);
    await page.getByTestId("cadastro-descricao").fill("Apartamento perto da UFU.");
    await expect(page.getByTestId("v2-conteudo")).toContainText("25 de 600");
    await page.getByTestId("cadastro-continuar").click();
    const erro = page.getByTestId("v2-conteudo").getByTestId("v2-erro");
    await expect(erro).toHaveText("A descrição precisa de pelo menos 60 caracteres.");
    await expect(page.getByTestId("cadastro-descricao")).toHaveAttribute("aria-describedby", "descricao-erro");
    await expect(page.getByTestId("passo-titulo")).toHaveText("Título e descrição");
    await ctx.close();
  });
});
