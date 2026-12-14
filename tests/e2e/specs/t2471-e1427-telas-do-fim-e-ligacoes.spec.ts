import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirGrupo, abrirMenu, barraDoPapel, destinoDoMenu, enderecosDoMenu, faixa, painelDoMenu } from "../fixtures/menu-unico";

/*
  t2471 — E1427 produção (Gerente, 12/12/2026: o Daniel aprovou os mockups do menu e das telas seguintes) @E1427:
  1. as ligações do menu único na casca REAL: cada item no destino do mapa de docs/mockups/menu-destinos-celular.html
     (Ver perfil, as duas Visões gerais com o papel, Editar anúncio, a Conta com as rotas do mapa), sem destino repetido;
  2. as quatro telas novas do fim do menu: Fale com a Viva (15), Avalie o aplicativo (16), Configurações (17) e Sair (18),
     a 390 e a 1280 px, sem rolagem de lado. As capturas ficam em test-results/t2471 para o lado a lado com o mockup.
*/
const SAIDA = "test-results/t2471";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2471.${sufixo}@lab.vivanomads.test`, nome: "Dora Dona", role: "owner" as const };
const ids: string[] = [];
let imovel = "";

async function entrar(browser: Browser, largura: number): Promise<Page> {
  const p = await (await browser.newContext()).newPage();
  await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
  await entrarNaPagina(p, dono.email, senha);
  await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
  await expect(faixa(p)).toBeVisible({ timeout: 30_000 });
  return p;
}

async function semRolagemDeLado(p: Page) {
  const largura = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(largura, "sem rolagem de lado").toBeLessThanOrEqual(0);
}

test.describe("t2471 — o menu ligado ao mapa e as telas do fim @E1427", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (conta real com sessão).");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.beforeAll(async () => {
    ids.push(await criarConta(dono, senha));
    imovel = await criarImovelPronto(ids[0], `Studio T2471 ${sufixo}`, { ativo: true });
  });
  test.afterAll(async () => apagarContas(ids));

  test("390 px — cada item no destino do mapa, nenhum repetido; Ver perfil, Editar anúncio e a Conta nas rotas do mapa", async ({ browser }) => {
    const p = await entrar(browser, 390);
    const todos = await enderecosDoMenu(p);
    expect(todos.filter((h, i) => todos.indexOf(h) !== i), "nenhum destino repetido").toEqual([]);
    for (const h of [
      "/dashboard/pedidos-cidade",
      // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12): o Início único em vez das duas Visões gerais com ?modo=.
      "/dashboard",
      "/dashboard/imoveis/editar",
      "/dashboard/imoveis",
      "/dashboard/conta/taxas-e-pagamentos",
      "/dashboard/conta/documentos-e-verificacao",
      "/dashboard/conta/dados-fiscais",
      "/dashboard/fale-com-a-viva",
      "/dashboard/avalie-o-aplicativo",
      "/dashboard/configuracoes",
    ])
      expect(todos, h).toContain(h);
    expect(todos).not.toContain("/dashboard/conta");
    expect(todos.filter((h) => /[?&]modo=/.test(h)), "nenhum ?modo=").toEqual([]);
    await p.keyboard.press("Escape");

    // ASSERÇÃO ALTERADA (E1487, um perfil só): "Ver perfil" leva ao Perfil (o mesmo destino da foto), que abre com o bloco
    // "Como os outros veem você". Antes: /dashboard/conta/perfil-publico.
    const painel = await abrirMenu(p);
    await painel.getByTestId("mu-cartao-perfil").click();
    await expect(p).toHaveURL(/\/dashboard\/conta\/perfil\/?$/, { timeout: 30_000 });
    await expect(p.getByTestId("perfil-como-te-veem")).toBeVisible({ timeout: 30_000 });

    // Editar anúncio (tela 6): a lista, depois a casa — mesmo com um anúncio só. Asserção alterada (decisão do Gerente de
    // 21:40 CST, mockup aprovado da tela 6): antes o menu ia direto à edição; agora a URL fica na escolha, a linha da casa
    // está lá e é ela que abre a edição. Os testids são os da página da Code 6 (#4687), que vale dos dois lados.
    await abrirMenu(p);
    await abrirGrupo(p, "imoveis"); // E1487: Editar anúncio mora em Meus imóveis
    await destinoDoMenu(p, "/dashboard/imoveis/editar").click();
    await expect(p).toHaveURL(/\/dashboard\/imoveis\/editar$/, { timeout: 30_000 });
    const unica = p.getByTestId("escolher-casa").locator(`[data-testid="escolher-casa-linha"][data-imovel="${imovel}"]`);
    await expect(unica).toBeVisible({ timeout: 30_000 });
    await expect(p.getByTestId("escolher-casa-linha"), "a lista aparece com um anúncio só").toHaveCount(1);
    await unica.click();
    await expect(p).toHaveURL(new RegExp(`/dashboard/imoveis/${imovel}/editar`), { timeout: 30_000 });

    // A Conta: as rotas do mapa abrem, até as telas 10, 12 e 13 chegarem, a seção que faz o papel.
    for (const [href, url, h1] of [
      ["/dashboard/conta/taxas-e-pagamentos", /\/dashboard\/conta\/taxas-e-pagamentos/, "Pagamentos"],
      ["/dashboard/conta/documentos-e-verificacao", /\/dashboard\/conta\/seguranca/, "Segurança e verificações"],
      ["/dashboard/conta/dados-fiscais", /\/dashboard\/conta\/dados-fiscais/, "Meus dados"],
    ] as const) {
      await abrirMenu(p);
      await abrirGrupo(p, "conta");
      await destinoDoMenu(p, href).click();
      await expect(p).toHaveURL(url, { timeout: 30_000 });
      await expect(p.getByRole("heading", { level: 1, name: h1 }).filter({ visible: true })).toBeVisible({ timeout: 30_000 });
    }
  });

  // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12: "sai a troca de modo do menu"): antes, cada Visão geral (?modo=) trocava o
  // modo. Agora o Início único abre o Início e a troca é o interruptor dele (E1467); um link guardado com ?modo= ainda
  // acerta o modo ao chegar.
  test("390 px — o Início único abre o Início; a troca de modo é o interruptor; um link antigo com ?modo= ainda a acerta", async ({ browser }) => {
    const p = await entrar(browser, 390);
    await abrirMenu(p);
    await destinoDoMenu(p, "/dashboard").click();
    await expect(p).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
    await p.getByTestId("inicio-modo-morador").click();
    await expect(barraDoPapel(p)).toHaveAttribute("data-papel", "morador", { timeout: 30_000 });
    await p.goto("/dashboard?modo=proprietario", { waitUntil: "domcontentloaded" });
    await expect(p).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
    await expect(barraDoPapel(p)).toHaveAttribute("data-papel", "proprietario", { timeout: 30_000 });
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — Fale com a Viva (15): os temas, a equipe, a emergência e o botão`, async ({ browser }) => {
      const p = await entrar(browser, largura);
      await abrirMenu(p);
      await abrirGrupo(p, "ajuda"); // E1487: Fale com a Viva mora na Ajuda
      await destinoDoMenu(p, "/dashboard/fale-com-a-viva").click();
      const tela = p.getByTestId("tela-fale");
      await expect(tela).toBeVisible({ timeout: 30_000 });
      await expect(painelDoMenu(p)).toBeHidden();
      await expect(tela.getByRole("heading", { level: 1 })).toHaveText("Fale com a Viva");
      await expect(p.getByText("← Voltar").or(p.getByTestId("voltar-painel")).filter({ visible: true }), "um Voltar só, o da casca").toHaveCount(1);
      await expect(tela.getByTestId("fale-temas").locator("a")).toHaveText([/Contratos e pagamentos/, /A minha estadia/, /Anunciar uma casa/, /Segurança e confiança/]);
      expect(await tela.getByTestId("fale-temas").locator("a").evaluateAll((a) => a.map((x) => x.getAttribute("href")))).toEqual(["/ajuda/contratos", "/ajuda/morador", "/ajuda/proprietarios", "/ajuda/seguranca"]);
      await expect(tela.getByTestId("fale-emergencia")).toContainText("193 ou 190");
      await semRolagemDeLado(p);
      await p.screenshot({ path: `${SAIDA}/real-15-fale-${largura}.png`, animations: "disabled" });
      await tela.getByTestId("fale-enviar").click();
      await expect(p).toHaveURL(/\/ajuda\/fale-com-a-viva/, { timeout: 30_000 });
      await p.context().close();
    });

    test(`${largura} px — Avalie o aplicativo (16): sem o aplicativo na loja, Avaliar agora fica desligado (E1482)`, async ({ browser }) => {
      const p = await entrar(browser, largura);
      await abrirMenu(p);
      await abrirGrupo(p, "ajuda"); // E1487: Avalie o aplicativo mora na Ajuda
      await destinoDoMenu(p, "/dashboard/avalie-o-aplicativo").click();
      const tela = p.getByTestId("tela-avalie");
      await expect(tela).toBeVisible({ timeout: 30_000 });
      await expect(tela.getByRole("heading", { level: 1 })).toHaveText("Gostas da Viva?");
      const agora = tela.getByTestId("avalie-agora");
      // Asserção alterada (E1482, cura interina): o aplicativo ainda não está na Play (a página responde 404) e a chave
      // NEXT_PUBLIC_APP_ANDROID_PUBLICADO não está ligada na Vercel; o botão fica desligado e a tela diz o estado. Ligada
      // a chave, volta o link da loja (travas em src/lib/menu-unico/e1482-avalie-sem-loja.test.ts).
      await expect(agora).toBeDisabled();
      await expect(agora).not.toHaveAttribute("href", /.+/);
      await expect(tela.getByTestId("avalie-sem-loja")).toHaveText("O aplicativo da Viva ainda não está na loja. Quando estiver, é por este botão que você vai avaliá-lo.");
      await semRolagemDeLado(p);
      await p.screenshot({ path: `${SAIDA}/real-16-avalie-${largura}.png`, animations: "disabled" });
      await p.context().close();
    });

    test(`${largura} px — Configurações (17): idioma por dentro, as páginas da conta, a versão e Guardar desligado`, async ({ browser }) => {
      const p = await entrar(browser, largura);
      await abrirMenu(p);
      await abrirGrupo(p, "conta"); // E1487: Configurações fecha a Conta
      await destinoDoMenu(p, "/dashboard/configuracoes").click();
      const tela = p.getByTestId("tela-configuracoes");
      await expect(tela).toBeVisible({ timeout: 30_000 });
      await expect(tela.getByRole("heading", { level: 1 })).toHaveText("Configurações");
      await expect(tela.getByTestId("config-idioma")).toContainText("Português");
      await semRolagemDeLado(p);
      await p.screenshot({ path: `${SAIDA}/real-17-configuracoes-${largura}.png`, animations: "disabled" });
      await tela.getByTestId("config-idioma").locator("summary").click();
      await expect(tela.getByTestId("seletor-idioma-celular")).toBeVisible();
      await expect(tela.getByTestId("config-acessibilidade")).toContainText("em breve");
      await expect(tela.getByTestId("config-privacidade")).toHaveAttribute("href", "/dashboard/conta/privacidade");
      await expect(tela.getByTestId("config-sobre")).toHaveAttribute("href", "/sobre");
      await expect(tela.getByTestId("config-apagar")).toHaveAttribute("href", "/dashboard/conta/apagar");
      await expect(tela.getByTestId("config-versao")).toHaveText(/^Versão \d+\.\d+\.\d+$/);
      await expect(tela.getByTestId("config-guardar")).toBeDisabled();
      await semRolagemDeLado(p);
      await tela.getByTestId("config-privacidade").click();
      await expect(p).toHaveURL(/\/dashboard\/conta\/privacidade/, { timeout: 30_000 });
      await p.context().close();
    });
  }

  // Tela 6 com duas casas (a lista aparece sempre: decisão do Gerente de 21:40 CST). Asserção alterada (a mesma decisão):
  // os testids passam aos da página da Code 6 (escolher-casa, escolher-casa-linha com data-imovel), e a frase de cima deixa
  // de ser lida à letra, porque a página final é a dela; o resto da prova fica igual.
  test("390 e 1280 px — Editar anúncio com duas casas: a escolha (Editar no anúncio ativo, Continuar no rascunho)", async ({ browser }) => {
    const rascunho = await criarImovelPronto(ids[0], `Rascunho T2471 ${sufixo}`, { ativo: false });
    for (const largura of [390, 1280] as const) {
      const p = await entrar(browser, largura);
      await abrirMenu(p);
      await abrirGrupo(p, "imoveis"); // E1487: Editar anúncio mora em Meus imóveis
      await destinoDoMenu(p, "/dashboard/imoveis/editar").click();
      await expect(p).toHaveURL(/\/dashboard\/imoveis\/editar$/, { timeout: 30_000 });
      const tela = p.getByTestId("escolher-casa");
      await expect(tela.getByRole("heading", { level: 1 })).toHaveText("Editar anúncio");
      await expect(tela).toContainText(/casa que (queres|você quer) editar/);
      const linhas = tela.getByTestId("escolher-casa-linha");
      await expect(linhas).toHaveCount(2);
      const ativo = tela.locator(`[data-testid="escolher-casa-linha"][data-imovel="${imovel}"]`);
      await expect(ativo).toContainText(`Studio T2471 ${sufixo}`);
      await expect(ativo).toContainText("Anúncio ativo");
      await expect(ativo).toContainText("Editar");
      await expect(ativo).toHaveAttribute("href", `/dashboard/imoveis/${imovel}/editar`);
      const draft = tela.locator(`[data-testid="escolher-casa-linha"][data-imovel="${rascunho}"]`);
      await expect(draft).toContainText(`Rascunho T2471 ${sufixo}`);
      await expect(draft).toContainText("Continuar");
      expect(await draft.getAttribute("href")).toMatch(new RegExp(`^/dashboard/imoveis/novo\\?draft=${rascunho}`));
      await expect(tela.getByTestId("escolher-casa-anunciar")).toHaveAttribute("href", "/dashboard/imoveis/novo");
      await expect(p.getByText("← Voltar").or(p.getByTestId("voltar-painel")).filter({ visible: true }), "um Voltar só, o da casca").toHaveCount(1);
      await semRolagemDeLado(p);
      await p.screenshot({ path: `${SAIDA}/real-06-escolher-casa-${largura}.png`, animations: "disabled" });
      await ativo.click();
      await expect(p).toHaveURL(new RegExp(`/dashboard/imoveis/${imovel}/editar`), { timeout: 30_000 });
      await p.context().close();
    }
  });

  test("390 px — Sair (18): a confirmação; Ficar na Viva volta com a sessão; Sair sai deste aparelho", async ({ browser }) => {
    const p = await entrar(browser, 390);
    await p.goto("/dashboard/favoritos", { waitUntil: "domcontentloaded" });
    await expect(faixa(p)).toBeVisible({ timeout: 30_000 });
    await abrirMenu(p);
    await painelDoMenu(p).getByTestId("mu-sair").click();
    const tela = p.getByTestId("tela-sair");
    await expect(tela).toBeVisible({ timeout: 30_000 });
    await expect(tela.getByRole("heading", { level: 1 })).toHaveText("Sair da Viva?");
    await semRolagemDeLado(p);
    await p.screenshot({ path: `${SAIDA}/real-18-sair-390.png`, animations: "disabled" });
    // Ficar na Viva: volta à tela de onde veio, ainda com sessão.
    await tela.getByTestId("sair-ficar").click();
    await expect(p).toHaveURL(/\/dashboard\/favoritos/, { timeout: 30_000 });
    await expect(faixa(p)).toBeVisible();
    // Sair: a saída de sempre; o painel volta a pedir a entrada.
    await abrirMenu(p);
    await painelDoMenu(p).getByTestId("mu-sair").click();
    await p.getByTestId("sair-confirmar").click();
    await expect(p).toHaveURL((u) => u.pathname === "/", { timeout: 30_000 });
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(p).toHaveURL(/\/auth/, { timeout: 30_000 });
    await p.context().close();
  });
});
