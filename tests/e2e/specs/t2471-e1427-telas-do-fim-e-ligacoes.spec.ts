import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrarNaPagina, novaSenha, novoSufixo } from "../fixtures/laboratorio";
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
      // Asserção alterada (menu, tela 10): a tela tem página própria, com o nome dela (antes mostrava a seção Pagamentos).
      ["/dashboard/conta/taxas-e-pagamentos", /\/dashboard\/conta\/taxas-e-pagamentos/, "Taxas e pagamentos"],
      // Asserção alterada (menu, tela 12): a tela tem página própria, já não cai em Segurança e verificações.
      ["/dashboard/conta/documentos-e-verificacao", /\/dashboard\/conta\/documentos-e-verificacao/, "Documentos e verificação"],
      // Asserção alterada (menu, tela 13): a tela tem página própria, com o nome dela (antes mostrava Meus dados).
      ["/dashboard/conta/dados-fiscais", /\/dashboard\/conta\/dados-fiscais/, "Dados fiscais"],
    ] as const) {
      await abrirMenu(p);
      await abrirGrupo(p, "conta");
      await destinoDoMenu(p, href).click();
      await expect(p).toHaveURL(url, { timeout: 30_000 });
      await expect(p.getByRole("heading", { level: 1, name: h1 }).filter({ visible: true })).toBeVisible({ timeout: 30_000 });
    }
  });

  // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12: "sai a troca de modo do menu"): antes, cada Visão geral (?modo=) trocava o
  // modo. Agora o Início único abre o Início; um link guardado com ?modo= ainda acerta o modo ao chegar.
  // ASSERÇÃO ALTERADA (E1495, Gerente 14/12 — menu único SEM troca de modo): o Início já não tem o grupo «Modo» com os
  // botões Morador e Proprietário (o interruptor do E1467), e as abas de trabalho são as da CONTA: não mudam com o modo.
  // Antes: tocava-se em "Morador" no Início e a barra passava a "morador"; o link com ?modo=proprietario devolvia-a.
  test("390 px — o Início único abre o Início, sem grupo «Modo»; as abas são as da conta; um link antigo com ?modo= ainda acerta o modo", async ({ browser }) => {
    const p = await entrar(browser, 390);
    await abrirMenu(p);
    await destinoDoMenu(p, "/dashboard").click();
    await expect(p).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
    await expect(p.getByTestId("inicio-topo")).toBeVisible({ timeout: 30_000 });
    await expect(p.getByRole("group", { name: "Modo" })).toHaveCount(0);
    await expect(p.locator('[data-testid^="inicio-modo"]')).toHaveCount(0);
    await expect(barraDoPapel(p)).toHaveAttribute("data-papel", "proprietario", { timeout: 30_000 });
    await p.goto("/dashboard?modo=proprietario", { waitUntil: "domcontentloaded" });
    await expect(p).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
    await expect(p.getByTestId("inicio-dono")).toBeVisible({ timeout: 30_000 });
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
      // Asserção alterada (decisão do Gerente, fatia B, d15 e MU-8): o número fixo segue o mockup (190) e o verbo vai para "você".
      await expect(tela.getByTestId("fale-emergencia")).toContainText("ligue 190 primeiro");
      // MU-9: o texto do cartão no apoio do mockup (#5D7280); o nome do tema na tinta (#17323F).
      expect(await tela.getByTestId("fale-emergencia").locator("p").first().evaluate((e) => getComputedStyle(e).color)).toBe("rgb(93, 114, 128)");
      expect(await tela.getByTestId("fale-temas").locator("a").first().locator("span span").first().evaluate((e) => getComputedStyle(e).color)).toBe("rgb(23, 50, 63)");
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
      // Asserção alterada (decisão do Gerente, fatia B, MU-8): "você", nunca "tu".
      await expect(tela.getByRole("heading", { level: 1 })).toHaveText("Você gosta da Viva?");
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
      // Fatia B, d17: o formulário do Guardar envolve os cartões; entre eles fica o mesmo espaço de 12 px da tela.
      const cartoes = await tela.locator("section").evaluateAll((ss) => ss.map((e) => { const r = e.getBoundingClientRect(); return [r.top, r.bottom]; }));
      expect(cartoes.length, "os três cartões").toBe(3);
      for (let i = 1; i < cartoes.length; i++) expect(cartoes[i][0] - cartoes[i - 1][1], "os cartões não se colam").toBeGreaterThanOrEqual(12);
      await tela.getByTestId("config-idioma").locator("summary").click();
      // Asserção alterada (decisão do Gerente, fatia B, d17: Guardar activo e ligado à gravação real): o idioma abre uma
      // escolha de verdade — o português marcado, o inglês "em breve" sem se poder escolher.
      await expect(tela.getByTestId("config-idioma-opcoes")).toBeVisible();
      await expect(tela.getByTestId("config-idioma-pt").getByRole("radio")).toBeChecked();
      await expect(tela.getByTestId("config-idioma-en").getByRole("radio")).toBeDisabled();
      await expect(tela.getByTestId("config-idioma-en")).toContainText("em breve");
      await expect(tela.getByTestId("config-acessibilidade")).toContainText("em breve");
      // Confirmação do Gerente (14/12): a Acessibilidade fica "em breve", sem a seta e sem levar a lado nenhum.
      await expect(tela.getByTestId("config-acessibilidade")).not.toContainText("›");
      expect(await tela.getByTestId("config-acessibilidade").evaluate((e) => e.tagName)).not.toBe("A");
      await expect(tela.getByTestId("config-privacidade")).toHaveAttribute("href", "/dashboard/conta/privacidade");
      await expect(tela.getByTestId("config-sobre")).toHaveAttribute("href", "/sobre");
      await expect(tela.getByTestId("config-apagar")).toHaveAttribute("href", "/dashboard/conta/apagar");
      await expect(tela.getByTestId("config-versao")).toHaveText(/^Versão \d+\.\d+\.\d+$/);
      // Asserção alterada (decisão do Gerente, fatia B, d17): Guardar activo, como no mockup, e a gravação é real — a
      // escolha chega à conta (user_metadata.idioma_app), lida do lado do servidor, e a tela diz que guardou.
      await adm().auth.admin.updateUserById(ids[0], { user_metadata: { idioma_app: null } });
      await expect(tela.getByTestId("config-guardar")).toBeEnabled();
      await tela.getByTestId("config-guardar").click();
      await expect(tela.getByTestId("config-guardado")).toHaveText("Guardado.", { timeout: 30_000 });
      const { data: gravado } = await adm().auth.admin.getUserById(ids[0]);
      expect(gravado.user?.user_metadata?.idioma_app, "o idioma gravado na conta").toBe("pt");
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

  // MU-3 (decisão do Gerente, fatia B): dentro do app, a versão mostrada é a dele — a que o app anuncia no User-Agent
  // (Constants.expoConfig.version, a do app.json) —, nas Configurações e no fim do menu; nunca o 1.0.0 do mockup.
  test("390 px — dentro do app, a versão mostrada é a do app (o User-Agent dele), nas Configurações e no fim do menu (MU-3)", async ({ browser }) => {
    const ctx = await browser.newContext({ userAgent: `${devicesUA()} VivaNomadsApp/9.8.7 (expo)`, viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    await entrarNaPagina(p, dono.email, senha);
    // O fim do menu, no painel (tela do app).
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(faixa(p)).toBeVisible({ timeout: 30_000 });
    await abrirMenu(p);
    await expect(painelDoMenu(p).getByTestId("mu-versao")).toHaveText("9.8.7");
    // As Configurações leem o mesmo User-Agent no servidor (e, desde a ordem de 14/12, são tela do app: sem o aviso).
    await p.goto("/dashboard/configuracoes", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("config-versao")).toHaveText("Versão 9.8.7", { timeout: 30_000 });
    await ctx.close();
  });

  // Ordem do Gerente (14/12): as quatro telas do fim ficam em ROTAS_APP. Dentro do app, tocadas no menu, abrem a tela —
  // não o aviso "Esta parte fica no site" — e o Sair sai de verdade.
  test("390 px — dentro do app, as telas 15 a 18 abrem pelo menu sem o aviso de site, e o Sair sai (ROTAS_APP)", async ({ browser }) => {
    const ctx = await browser.newContext({ userAgent: `${devicesUA()} VivaNomadsApp/9.8.7 (expo)`, viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    await entrarNaPagina(p, dono.email, senha);
    const aviso = p.getByRole("dialog", { name: "Esta parte fica no site" });
    // E1487 (v3.1, ao juntar a main com o #4744): no menu v3.1 as telas do fim moram dentro dos grupos — Fale com a Viva
    // e Avalie o aplicativo na Ajuda, Configurações no fim da Conta —, por isso o grupo abre antes do toque.
    const telas = [
      ["/dashboard/fale-com-a-viva", "tela-fale", "ajuda"],
      ["/dashboard/avalie-o-aplicativo", "tela-avalie", "ajuda"],
      ["/dashboard/configuracoes", "tela-configuracoes", "conta"],
    ] as const;
    for (const [rota, id, grupo] of telas) {
      await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await expect(faixa(p)).toBeVisible({ timeout: 30_000 });
      await abrirMenu(p);
      await abrirGrupo(p, grupo);
      await destinoDoMenu(p, rota).click();
      await expect(p).toHaveURL(new RegExp(`${rota}$`), { timeout: 30_000 });
      await expect(p.getByTestId(id), rota).toBeVisible({ timeout: 30_000 });
      await p.waitForLoadState("networkidle").catch(() => undefined);
      await expect(aviso, `${rota}: sem o aviso de site`).toHaveCount(0);
    }
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(faixa(p)).toBeVisible({ timeout: 30_000 });
    await abrirMenu(p);
    await painelDoMenu(p).getByTestId("mu-sair").click();
    await expect(p.getByTestId("tela-sair")).toBeVisible({ timeout: 30_000 });
    await p.waitForLoadState("networkidle").catch(() => undefined);
    await expect(aviso, "Sair: sem o aviso de site").toHaveCount(0);
    await p.getByTestId("sair-confirmar").click();
    await expect(p).toHaveURL((u) => !u.pathname.startsWith("/dashboard"), { timeout: 30_000 });
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(p).toHaveURL(/\/(auth|app)/, { timeout: 30_000 });
    await ctx.close();
  });

  // MU-7 (decisão do Gerente, E1427 fatia B): o botão principal das telas do fim é o .btn do mockup — #0B5136, 15 px,
  // peso 800 (com o arquivo de 800 carregado, não um negrito falso), raio 12 — e continua o primário único da tela.
  test("390 px — o botão principal das telas 15 a 18 é o do mockup: #0B5136, 15 px, peso 800, raio 12 (MU-7)", async ({ browser }) => {
    const p = await entrar(browser, 390);
    const telas = [
      ["/dashboard/fale-com-a-viva", "fale-enviar"],
      ["/dashboard/avalie-o-aplicativo", "avalie-agora"],
      ["/dashboard/configuracoes", "config-guardar"],
      ["/dashboard/sair", "sair-confirmar"],
    ] as const;
    for (const [rota, id] of telas) {
      await p.goto(rota, { waitUntil: "domcontentloaded" });
      const botao = p.getByTestId(id);
      await expect(botao, rota).toBeVisible({ timeout: 30_000 });
      const estilo = await botao.evaluate((el) => {
        const c = getComputedStyle(el);
        return { fundo: c.backgroundColor, tamanho: c.fontSize, peso: c.fontWeight, raio: c.borderTopLeftRadius, cor: c.color };
      });
      expect(estilo, rota).toEqual({ fundo: "rgb(11, 81, 54)", tamanho: "15px", peso: "800", raio: "12px", cor: "rgb(255, 255, 255)" });
      await expect(p.getByRole("main").locator('[data-cta="primary"]'), `${rota}: um primário só`).toHaveCount(1);
      // MU-9 (decisão do Gerente, 14/12: "o mockup vence"): o título na tinta do mockup (#17323F).
      expect(await p.getByRole("heading", { level: 1 }).evaluate((e) => getComputedStyle(e).color), `${rota}: título`).toBe("rgb(23, 50, 63)");
      const carregado = await p.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts].some((f) => f.weight === "800" && f.status === "loaded");
      });
      expect(carregado, `${rota}: a fonte de 800 carregada`).toBe(true);
    }
    await p.context().close();
  });

  // MU-10 (decisão do Gerente, 14/12): o "← Voltar" das telas do fim é o .voltar do mockup na cor e no tamanho — 13,5 px,
  // #0A5C63 —, com o peso 600 da casa. Fora destas telas, o Voltar do painel fica o de sempre (14 px, #1C6B3A).
  test("390 px — o Voltar das telas 15 a 18 e da 6 é o do mockup: 13,5 px, #0A5C63, peso 600 (MU-10)", async ({ browser }) => {
    const p = await entrar(browser, 390);
    const estiloDoVoltar = async (rota: string) => {
      await p.goto(rota, { waitUntil: "domcontentloaded" });
      const voltar = p.getByTestId("voltar-painel");
      await expect(voltar, rota).toBeVisible({ timeout: 30_000 });
      await expect(voltar).toHaveText(/Voltar/);
      return voltar.evaluate((el) => {
        const c = getComputedStyle(el);
        return { tamanho: c.fontSize, cor: c.color, peso: c.fontWeight };
      });
    };
    for (const rota of ["/dashboard/fale-com-a-viva", "/dashboard/avalie-o-aplicativo", "/dashboard/configuracoes", "/dashboard/sair", "/dashboard/imoveis/editar"]) {
      expect(await estiloDoVoltar(rota), rota).toEqual({ tamanho: "13.5px", cor: "rgb(10, 92, 99)", peso: "600" });
    }
    // ASSERÇÃO ALTERADA (pilha F, ao trazer a main: E1472 (2), Gerente — as páginas de Ferramentas têm o Voltar próprio,
    // `voltar-ferramentas`, link para a página que anuncia, aprovado pela Pista 4): o exemplo "fora das telas do fim" passa
    // à Conta, que mostra o Voltar do painel por regra explícita (painelMostraVoltar); o das Ferramentas é conferido à parte.
    expect(await estiloDoVoltar("/dashboard/conta"), "fora das telas do fim, o de sempre").toEqual({ tamanho: "14px", cor: "rgb(28, 107, 58)", peso: "600" });
    await p.goto("/dashboard/ferramentas", { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("voltar-ferramentas"), "Ferramentas: o Voltar próprio").toHaveAttribute("href", "/dashboard", { timeout: 30_000 });
    await expect(p.getByTestId("voltar-painel")).toHaveCount(0);
    await p.context().close();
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

/** O User-Agent de um Android comum, ao qual o app acrescenta a sua marca. */
function devicesUA(): string {
  return "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
}
