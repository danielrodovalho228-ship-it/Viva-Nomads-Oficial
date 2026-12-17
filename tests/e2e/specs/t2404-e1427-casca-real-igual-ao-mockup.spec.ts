import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirMenu, barraDeBaixo, faixa, painelDoMenu } from "../fixtures/menu-unico";

/*
  t2404 — E1427 (menu único, Daniel 11/12; referência atualizada pelo Gerente em 12/12 com os mockups sobre os prints
  do Furnished Finder) @E1427: a casca REAL fica igual aos mockups aprovados, lado a lado.
  O mockup é o protótipo aprovado (/laboratorio/prototipos/menu-unico/<papel>); a tela real é o /dashboard (e a /buscar)
  de uma conta do laboratório com o mesmo papel. Compara-se, a 390 e a 1280 px: a faixa (altura, fundo, borda, o ≡ no
  canto direito com 44 px, o sino e a foto), o painel (pela direita, a mesma largura, a altura toda, o cartão da pessoa
  no topo, a lista plana item a item com a marca de saída, os grupos fechados que abrem por dentro, Sair e a versão no fim) e a barra de baixo (a mesma altura e os mesmos 5
  botões de trabalho, sem aba Conta). A foto NÃO abre o menu. A faixa está também na busca com sessão. As capturas
  ficam lado a lado em test-results/t2404 (mockup-… e real-…) para a comparação do PR.
*/
const SAIDA = "test-results/t2404";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2404.${sufixo}@lab.vivanomads.test`, nome: "Dora Dona", role: "owner" as const };
const morador = { email: `morador.t2404.${sufixo}@lab.vivanomads.test`, nome: "Mauro Morador", role: "tenant" as const };
const ids: string[] = [];

type Medidas = {
  faixaAltura: number;
  faixaFundo: string;
  faixaBorda: string;
  hamDireita: number;
  hamLado: number;
  temSino: boolean;
  temFoto: boolean;
};

async function medirFaixa(p: Page): Promise<Medidas> {
  const f = faixa(p);
  await expect(f).toBeVisible({ timeout: 30_000 });
  const caixa = (await f.boundingBox())!;
  const ham = (await f.getByTestId("mu-abrir-menu").boundingBox())!;
  const estilo = await f.evaluate((el) => {
    const s = getComputedStyle(el);
    return { fundo: s.backgroundColor, borda: `${s.borderBottomWidth} ${s.borderBottomStyle} ${s.borderBottomColor}` };
  });
  return {
    faixaAltura: Math.round(caixa.height),
    faixaFundo: estilo.fundo,
    faixaBorda: estilo.borda,
    hamDireita: Math.round(caixa.x + caixa.width - (ham.x + ham.width)),
    hamLado: Math.round(Math.min(ham.width, ham.height)),
    temSino: (await f.locator('button[aria-label^="Notificações"]').count()) === 1,
    temFoto: (await f.getByTestId("mu-foto").count()) === 1,
  };
}

async function medirPainel(p: Page, largura: number) {
  const painel = await abrirMenu(p);
  const caixa = (await painel.boundingBox())!;
  const primeiro = await painel.locator('[data-testid="mu-cartao-perfil"], [data-testid^="mu-grupo-"], [data-testid="mu-item"]').first().getAttribute("data-testid");
  const gruposAbertos = await painel.locator('[data-testid^="mu-grupo-"][aria-expanded="true"]').count();
  const ultimo = await painel.locator('[data-testid="mu-sair"]').count();
  // E1427 atualizado (mockups de 12/12 sobre os prints do Furnished Finder): a lista plana, item a item, com a marca de
  // saída, e a versão no fim — iguais no protótipo e na casca real.
  const itens = (await painel.getByTestId("mu-lista").locator(":scope > li > :first-child").evaluateAll((els) =>
    els.map((e) => `${(e.textContent ?? "").trim()}${e.querySelector('[data-testid="mu-saida"]') ? " ↗" : ""}`),
  )) as string[];
  const versao = await painel.getByTestId("mu-versao").innerText();
  return {
    itens,
    versao,
    encostaADireita: Math.round(caixa.x + caixa.width) === largura,
    largura: Math.round(caixa.width),
    alturaToda: Math.round(caixa.height) >= (await p.evaluate(() => window.innerHeight)) - 1,
    primeiro,
    gruposAbertos,
    temSair: ultimo === 1,
  };
}

async function medirBarra(p: Page) {
  const barra = barraDeBaixo(p);
  await expect(barra).toBeVisible({ timeout: 30_000 });
  return {
    altura: Math.round((await barra.boundingBox())!.height),
    rotulos: (await barra.locator("[data-rotulo]").allInnerTexts()).map((t) => t.trim()),
  };
}

async function entrar(browser: Browser, email: string, largura: number): Promise<Page> {
  const p = await (await browser.newContext()).newPage();
  await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
  await entrarNaPagina(p, email, senha);
  return p;
}

async function mockup(browser: Browser, papel: string, largura: number): Promise<Page> {
  const p = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
  // Asserção alterada (E1487 variante A, decisão do Daniel de 15/12: com o modo dado, o menu mostra os grupos desse modo
  // mais os comuns, e traz o seletor): a casca real tem sempre um modo (o da conta), por isso o protótipo é aberto no
  // MESMO modo (?modo=, acrescentado ao protótipo antes de o teste apontar para ele). A comparação continua item a item.
  await p.goto(`/laboratorio/prototipos/menu-unico/${papel}?modo=${papel}`, { waitUntil: "domcontentloaded" });
  return p;
}

test.describe("t2404 — a casca real igual aos mockups aprovados @E1427", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (contas reais com sessão).");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.beforeAll(async () => {
    ids.push(await criarConta(dono, senha));
    await criarImovelPronto(ids[0], `Studio T2404 ${sufixo}`, { ativo: true });
    ids.push(await criarConta(morador, senha));
  });
  test.afterAll(async () => apagarContas(ids));

  for (const largura of [390, 1280] as const) {
    for (const c of [
      { papel: "proprietario", conta: dono },
      { papel: "morador", conta: morador },
    ] as const) {
      test(`${largura} px — ${c.papel}: faixa, painel${largura === 390 ? " e barra" : ""} iguais ao mockup`, async ({ browser }) => {
        const m = await mockup(browser, c.papel, largura);
        const r = await entrar(browser, c.conta.email, largura);
        await r.goto("/dashboard", { waitUntil: "domcontentloaded" });

        // A faixa: a mesma altura (44 px no celular, 56 px no computador), o mesmo fundo e a mesma borda; o ≡ no canto
        // direito com 44 px; o sino e a foto presentes.
        const fm = await medirFaixa(m);
        const fr = await medirFaixa(r);
        expect(fr.faixaAltura, "altura da faixa").toBe(largura === 390 ? 44 : 56);
        expect(fr).toEqual(fm);
        await m.screenshot({ path: `${SAIDA}/mockup-${c.papel}-${largura}.png` });
        await r.screenshot({ path: `${SAIDA}/real-${c.papel}-${largura}.png` });

        // A barra de baixo (celular): a mesma altura e os mesmos 5 botões de trabalho, sem Conta.
        if (largura === 390) {
          const bm = await medirBarra(m);
          const br = await medirBarra(r);
          expect(br.rotulos, "os 5 botões de trabalho").toEqual(bm.rotulos);
          expect(br.rotulos).toHaveLength(5);
          expect(br.rotulos).not.toContain("Conta");
          expect(Math.abs(br.altura - bm.altura), "altura da barra").toBeLessThanOrEqual(1);
        }

        // O painel: pela direita, a mesma largura, a altura toda, a pessoa no topo, os grupos fechados, Sair no fim.
        const pm = await medirPainel(m, largura);
        const pr = await medirPainel(r, largura);
        expect(pr).toEqual(pm);
        expect(pr.encostaADireita && pr.alturaToda && pr.temSair).toBe(true);
        expect(pr.primeiro).toBe("mu-cartao-perfil");
        await m.screenshot({ path: `${SAIDA}/mockup-${c.papel}-${largura}-menu.png` });
        await r.screenshot({ path: `${SAIDA}/real-${c.papel}-${largura}-menu.png` });
        await m.context().close();
        await r.context().close();
      });
    }
  }

  test("390 px — a foto leva ao Perfil e não abre o menu", async ({ browser }) => {
    const r = await entrar(browser, dono.email, 390);
    await r.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await faixa(r).getByTestId("mu-foto").click();
    await expect(r).toHaveURL(/\/dashboard\/conta\/perfil$/, { timeout: 30_000 });
    await expect(painelDoMenu(r)).toBeHidden();
    await r.context().close();
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — a busca com sessão tem a mesma faixa (sino, foto e ≡)`, async ({ browser }) => {
      const r = await entrar(browser, morador.email, largura);
      await r.goto("/dashboard", { waitUntil: "domcontentloaded" });
      const noPainel = await medirFaixa(r);
      await r.goto("/buscar", { waitUntil: "domcontentloaded" });
      const naBusca = await medirFaixa(r);
      expect(naBusca).toEqual(noPainel);
      await expect(r.getByTestId("topo-publico")).toHaveCount(0);
      await r.screenshot({ path: `${SAIDA}/real-busca-${largura}.png` });
      await r.context().close();
    });
  }
});
