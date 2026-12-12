import { test, expect, type Browser, type Locator, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { noPasso } from "../fixtures/cadastro";
import { prepararRascunho } from "../fixtures/rascunho-cadastro";
import { rotaDoPrototipo } from "../../../src/lib/prototipos/cadastro/fixtures";

/*
  t2388 — ORDEM-DUET-2330 (Cadastro v2, divergência #10): o PASSO 8 (Preço) do assistente real na moldura e no padrão
  visual do v2 aprovado — SÓ DESENHO. A comparação de píxeis (como a t2297) não cabe: o real tem blocos que o protótipo
  não tem (o consumo fixo ou real, a prévia do tudo incluído, a garantia, a negociação, a taxa de preparação), e as regras
  de dinheiro ficam como estão. Por isso mede-se o DESENHO contra o protótipo aberto na mesma largura, pelos estilos
  calculados no navegador:
   1. o topo: a pergunta e a linha de ajuda do protótipo (tamanho, peso e cor da letra iguais);
   2. o contentor: o passo em v2-conteudo, a grade do v2 (o mesmo intervalo entre blocos que o protótipo);
   3. os campos: o campo do valor e o do condomínio com a altura, o canto, a borda e a letra do protótipo; os rótulos
      com a letra do protótipo; a sugestão com o "Usar a sugestão" em link;
   4. a grelha: no computador, condomínio e consumo lado a lado (como condomínio e contas no protótipo); no telemóvel,
      um por baixo do outro;
   5. o comportamento de sempre: o consumo em linhas de rádio grava o modo, e o valor, o condomínio e a estimativa
      dão o mesmo "tudo incluído" (E139).
  Só no laboratório (o assistente pede login).
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2388.${sufixo}@lab.vivanomads.test`, nome: "Passo Oito Desenho", role: "owner" as const };
const ids: Record<string, string> = {};
const LARGURAS = [
  { largura: 390, altura: 844 },
  { largura: 1440, altura: 900 },
] as const;

type Estilo = Record<string, string>;
const PROPS_LETRA = ["fontSize", "fontWeight", "lineHeight", "color", "fontFamily"] as const;
const PROPS_CAMPO = ["height", "borderTopLeftRadius", "borderTopWidth", "borderTopColor", "backgroundColor", "fontSize", "paddingLeft"] as const;
const estilo = (l: Locator, props: readonly string[]) =>
  l.evaluate((e, ps) => {
    const c = getComputedStyle(e) as unknown as Record<string, string>;
    return Object.fromEntries(ps.map((p) => [p, c[p]]));
  }, props as string[]) as Promise<Estilo>;
const intervalo = (l: Locator) => l.evaluate((e) => getComputedStyle(e).rowGap);
const caixa = (l: Locator) => l.evaluate((e) => e.getBoundingClientRect().toJSON() as { x: number; y: number; width: number; height: number });

/** O protótipo do Passo 8 aberto na mesma largura: os estilos que o real tem de seguir. */
async function doPrototipo(browser: Browser, largura: number, altura: number) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, storageState: { cookies: [], origins: [] } });
  const p = await ctx.newPage();
  await p.goto(rotaDoPrototipo(8, "meio"));
  await expect(p.getByTestId("v2-moldura")).toBeVisible({ timeout: 30_000 });
  await p.evaluate(() => document.fonts.ready);
  const r = {
    pergunta: await estilo(p.getByTestId("v2-pergunta"), PROPS_LETRA),
    ajuda: await estilo(p.getByTestId("v2-pergunta").locator("xpath=following-sibling::p[1]"), PROPS_LETRA),
    grade: await intervalo(p.getByTestId("v2-conteudo").locator(":scope > div").first()),
    rotulo: await estilo(p.locator('label[for="preco"]'), PROPS_LETRA),
    campo: await estilo(p.getByTestId("v2-preco"), PROPS_CAMPO),
    condominio: await estilo(p.locator("#condominio"), PROPS_CAMPO),
    sugestao: await estilo(p.getByTestId("v2-preco-sugestao"), PROPS_LETRA),
    usar: await estilo(p.getByTestId("v2-usar-sugestao"), [...PROPS_LETRA, "textDecorationLine", "minHeight"]),
  };
  await ctx.close();
  return r;
}

async function abrirPasso8(page: Page, id: string) {
  await page.goto(`/dashboard/imoveis/novo?draft=${id}&etapa=preco`, { waitUntil: "domcontentloaded" });
  await noPasso(page, "preco", 30_000);
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
}

async function gravado(id: string): Promise<Record<string, unknown>> {
  const { data, error } = await adm().from("properties").select("draft_data").eq("id", id).single();
  if (error) throw error;
  return (data!.draft_data ?? {}) as Record<string, unknown>;
}

test.describe("t2388 — ORDEM-DUET-2330: o Passo 8 real no desenho do Cadastro v2 (só desenho)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 300_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    for (const nome of ["desenho", "comportamento"]) ids[nome] = await prepararRascunho(ids.dono, `Passo 8 t2388 ${nome} ${sufixo}`, { propertyType: "apartamento", bedrooms: "2" }, 0);
  });
  test.afterAll(async () => {
    await apagarContas([ids.dono]);
  });

  for (const { largura, altura } of LARGURAS) {
    test(`${largura} px — o topo, o contentor, os campos e a grelha seguem o protótipo`, async ({ browser }) => {
      const proto = await doPrototipo(browser, largura, altura);
      const ctx = await browser.newContext({ viewport: { width: largura, height: altura } });
      const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
      await abrirPasso8(page, ids.desenho);

      // 1. O topo: a pergunta e a linha de ajuda do protótipo.
      const pergunta = page.getByTestId("passo-titulo");
      // Asserção alterada (E1436 fatia 1, 12/12): o título do mockup e1436 ("Preço e custos").
      await expect(pergunta).toHaveText("Preço e custos");
      expect(await estilo(pergunta, PROPS_LETRA), "a pergunta com a letra do protótipo").toEqual(proto.pergunta);
      const ajuda = pergunta.locator("xpath=following-sibling::p[1]");
      // Asserção alterada (E1436 fatia 1, 12/12): a linha do porquê do mockup e1436.
      await expect(ajuda).toHaveText("O morador vê um valor só, sem surpresa. Aqui você monta esse valor e vê o que fica para você.");
      expect(await estilo(ajuda, PROPS_LETRA), "a ajuda com a letra do protótipo").toEqual(proto.ajuda);
      await expect(page.getByTestId("passo-subtitulo")).toHaveCount(0);

      // 2. O contentor: o passo em v2-conteudo, com a grade do protótipo.
      const passo = page.getByTestId("v2-conteudo").getByTestId("etapa-preco");
      await expect(passo).toBeVisible();
      expect(await intervalo(passo), "o intervalo entre blocos do protótipo").toBe(proto.grade);

      // 3. Os campos e os rótulos.
      expect(await estilo(page.locator('label[for="preco"]'), PROPS_LETRA), "o rótulo do valor").toEqual(proto.rotulo);
      expect(await estilo(page.getByTestId("cadastro-preco"), PROPS_CAMPO), "o campo do valor").toEqual(proto.campo);
      expect(await estilo(page.getByTestId("cadastro-condominio"), PROPS_CAMPO), "o campo do condomínio").toEqual(proto.condominio);
      for (const rotulo of ['label[for="condominio"]', '[data-testid="v2-consumo"] > legend']) {
        expect(await estilo(page.locator(rotulo), PROPS_LETRA), rotulo).toEqual(proto.rotulo);
      }
      await expect(page.getByTestId("consumo-fixed").locator('input[type="radio"]')).toHaveCount(1);
      await expect(page.getByTestId("consumo-real").locator('input[type="radio"]')).toHaveCount(1);

      // 4. A grelha: lado a lado no computador; um por baixo do outro no telemóvel.
      // As duas células da grelha (não os rótulos: o <label> é inline e a <legend> é bloco, e as caixas delas começam a
      // alturas diferentes dentro da mesma linha).
      const celulas = page.getByTestId("v2-preco-grelha").locator(":scope > *");
      await expect(celulas).toHaveCount(2);
      await expect(celulas.nth(1)).toHaveAttribute("data-testid", "v2-consumo");
      const cond = await caixa(celulas.nth(0));
      const cons = await caixa(celulas.nth(1));
      if (largura >= 640) {
        expect(Math.abs(cond.y - cons.y), "condomínio e consumo na mesma linha").toBeLessThan(2);
        expect(cons.x, "o consumo à direita").toBeGreaterThan(cond.x + cond.width);
      } else {
        expect(cons.y, "o consumo por baixo do condomínio").toBeGreaterThan(cond.y + cond.height);
      }
      await ctx.close();
    });
  }

  test("o comportamento de sempre: o consumo em rádio grava o modo; valor, condomínio e estimativa dão o tudo incluído", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await entrarNaPagina(await ctx.newPage(), dono.email, senha);
    const id = ids.comportamento;
    await abrirPasso8(page, id);
    // W-3: nada escolhido de início.
    await expect(page.getByTestId("consumo-fixed").locator("input")).not.toBeChecked();
    await expect(page.getByTestId("consumo-real").locator("input")).not.toBeChecked();

    await page.getByTestId("cadastro-preco").fill("3600");
    await page.getByTestId("cadastro-condominio").fill("350");
    await page.getByTestId("consumo-fixed").click();
    await expect(page.getByTestId("consumo-fixed").locator("input")).toBeChecked();
    await page.getByTestId("cadastro-consumo").fill("150");
    await expect(page.getByTestId("cadastro-tudo-incluido")).toHaveText(/R\$\s?4\.100\/mês tudo incluído/);
    await expect.poll(async () => (await gravado(id)).utilitiesMode, { timeout: 15_000 }).toBe("fixed");

    await page.getByTestId("consumo-real").click();
    await expect(page.getByTestId("consumo-real").locator("input")).toBeChecked();
    await expect(page.getByTestId("consumo-fixed").locator("input")).not.toBeChecked();
    await expect(page.getByTestId("cadastro-consumo")).toHaveCount(0);
    await expect.poll(async () => (await gravado(id)).utilitiesMode, { timeout: 15_000 }).toBe("real");
    await ctx.close();
  });
});
