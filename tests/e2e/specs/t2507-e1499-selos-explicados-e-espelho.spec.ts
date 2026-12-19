import { test, expect, type Locator, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, criarLead, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { trocarPapelPeloMenu } from "../fixtures/menu-unico";

/*
  T2507 — DEFEITO da prova ao vivo das 06:00 (Gerente, 16/12) sobre o #4815 fundido (E1498/E1499).
   1. Os selos apareciam ao vivo em todas as superfícies SEM a explicação: o "E-mail confirmado" e o "Vínculo
      profissional · <domínio>" saíam sem o toque. A especificação fechada: "só verificações que existem, cada uma com o
      que quer dizer". Trava: em cada superfície (espelho, página pública, os dois cartões do anúncio e a candidatura),
      nenhum selo sem o toque e cada toque abre a frase que começa pelo nome do selo.
   2. O espelho logado e a página pública. Decisão do coordenador (17/12): o DP-1 já decidido, opção A — o espelho mostra
      UMA lista, a do MODO ATIVO, e a etiqueta, os números e a frase de quem ainda não tem estadias seguem esse modo. Por
      isso a lista dos fatos da página pública (data-fato) não entra no espelho. Trava: o espelho do Teo, no modo
      Proprietário, tem a etiqueta do modo, uma lista só (a frase do arranque a frio do modo, sem nenhum data-fato) e os
      MESMOS selos da página pública, cada um com a frase.
  O Teo: e-mail confirmado, telefone verificado e vínculo com ufg.br, um anúncio ativo e nenhuma estadia concluída.
  A Ana (moradora, e-mail e telefone) candidata-se ao anúncio do Teo. A 390 e a 1280 px.
  Unitários: src/lib/perfil/selos-explicados.test.ts e src/lib/perfil/fatos-do-dono.test.ts.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const teo = { email: `teo.t2507.${sufixo}@lab.vivanomads.test`, nome: "Teo Ramos", role: "owner" as const };
const ana = { email: `ana.t2507.${sufixo}@lab.vivanomads.test`, nome: "Ana Dias", role: "tenant" as const };
const ids: { teo?: string; ana?: string; imovel?: string } = {};

/** O selo de telefone pede as duas metades (0150). Um número por conta (o auth.users.phone é único). */
async function confirmarTelefone(id: string): Promise<void> {
  const numero = `55629${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  const { error: e1 } = await adm().auth.admin.updateUserById(id, { phone: numero, phone_confirm: true });
  if (e1) throw e1;
  const { error: e2 } = await adm().from("telefone_verificacao").upsert({ user_id: id, verificado_em: new Date().toISOString() }, { onConflict: "user_id" });
  if (e2) throw e2;
}

/** Cada selo da linha tem o toque e o toque abre a frase dele (que começa pelo nome do selo). Nenhum selo sem toque. */
async function exigirSelosExplicados(linha: Locator, nomes: string[]): Promise<void> {
  await expect(linha).toBeVisible({ timeout: 30_000 });
  await expect(linha.getByTestId("selo-explicado-simples"), "selo sem explicação").toHaveCount(0);
  const selos = linha.getByTestId("selo-explicado");
  await expect(selos).toHaveCount(nomes.length);
  for (const nome of nomes) {
    const selo = selos.filter({ hasText: nome });
    await expect(selo).toHaveCount(1);
    const botao = selo.getByTestId("selo-explicado-botao");
    await expect(botao).toHaveAttribute("aria-expanded", "false");
    await botao.click();
    await expect(botao).toHaveAttribute("aria-expanded", "true");
    const frase = selo.getByTestId("selo-explicado-frase");
    await expect(frase).toBeVisible();
    expect((await frase.textContent())!.trim().startsWith(`${nome}`), `a frase de "${nome}"`).toBe(true);
  }
}

/** Os fatos de uma superfície: [chave, texto] na ordem em que aparecem. */
async function fatos(p: Page, raiz: Locator): Promise<string[][]> {
  await expect(raiz.locator("[data-fato]").first()).toBeVisible({ timeout: 30_000 });
  return raiz.locator("[data-fato]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-fato") ?? "", (e.textContent ?? "").replace(/\s+/g, " ").trim()]));
}

async function semEstouro(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

const SELOS_TEO = ["E-mail confirmado", "Telefone verificado", "Vínculo profissional · ufg.br"];

test.describe("T2507 — prova ao vivo: os selos explicados em todas as superfícies; o espelho segue o modo ativo", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  // Sem "serial": uma superfície reprovada não esconde as outras (a prova ao vivo quer ver todas). Depois de uma falha o
  // laboratório abre um worker novo, que cria contas novas (o sufixo é deste módulo) e as apaga no fim.
  test.describe.configure({ timeout: 180_000 });

  test.beforeAll(async () => {
    ids.teo = await criarConta(teo, senha);
    ids.ana = await criarConta(ana, senha);
    ids.imovel = await criarImovelPronto(ids.teo, `Studio do Lago ${sufixo}`, { ativo: true, preco: 2800 });
    await confirmarTelefone(ids.teo);
    await confirmarTelefone(ids.ana);
    const agora = new Date().toISOString();
    const { error } = await adm()
      .from("vinculo_profissional")
      .upsert({ user_id: ids.teo, dominio: "ufg.br", codigo_hash: "t2507", expira_em: agora, confirmado_em: agora }, { onConflict: "user_id" });
    if (error) throw error;
    await criarLead(ids.teo, ids.ana, ids.imovel);
  });
  test.afterAll(async () => {
    await apagarContas([ids.teo, ids.ana]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — o espelho do Teo segue o modo ativo (opção A) e tem os mesmos selos da página pública`, async ({ browser }) => {
      const pub = await browser.newPage();
      await pub.setViewportSize({ width: largura, height: 900 });
      await pub.goto(`/proprietario/${ids.teo}`);
      // A página pública continua com os fatos do dono (fatosDoDono), com a resposta e os imóveis.
      const naPagina = await fatos(pub, pub.getByTestId("pagina-proprietario"));
      expect(naPagina.map(([c]) => c)).toEqual(expect.arrayContaining(["imoveis", "resposta"]));
      const p = await entrar(browser, teo.email, senha);
      await p.setViewportSize({ width: largura, height: 900 });
      await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await trocarPapelPeloMenu(p, "proprietario");
      await p.goto("/dashboard/conta/perfil");
      // Asserção alterada (decisão do coordenador, 17/12 — DP-1, opção A): o espelho não repete a lista dos fatos da
      // página; mostra UMA lista, a do modo ativo. O Teo, sem estadia concluída nem nota, vê a frase do arranque a frio
      // do modo Proprietário, e nenhum data-fato.
      await expect(p.getByTestId("perfil-etiqueta-modo")).toHaveText("Perfil · Proprietário", { timeout: 30_000 });
      const espelho = p.getByTestId("seu-perfil-publico");
      const arranque = espelho.getByTestId("perfil-numeros-arranque");
      await expect(arranque).toBeVisible({ timeout: 30_000 });
      await expect(arranque).toHaveAttribute("data-modo", "proprietario");
      await expect(espelho.getByTestId("perfil-numeros")).toHaveCount(0);
      // Asserção alterada (item 54, ronda de prova das 03h do Gerente, 19/12): o cabeçalho do espelho diz o desde, os
      // imóveis e a resposta como a página pública (antes: nenhum data-fato, e o topo dizia só o ano e nada dos imóveis
      // nem da resposta). A lista de números continua uma só; a lista inteira dos fatos da página (cidade, estadias,
      // idiomas) não entra. Mais forte que antes: as três chaves, nesta ordem, com o MESMO texto da página pública.
      const noEspelho = await fatos(p, espelho);
      expect(noEspelho.map(([c]) => c)).toEqual(["desde", "imoveis", "resposta"]);
      for (const [chave, texto] of noEspelho) expect(naPagina.find(([c]) => c === chave)?.[1], chave).toBe(texto);
      await expect(espelho.getByTestId("perfil-fatos")).toHaveCount(0);
      // Os mesmos selos, cada um com a sua frase.
      await exigirSelosExplicados(espelho.getByTestId("perfil-publico-selos"), SELOS_TEO);
      await exigirSelosExplicados(pub.getByTestId("proprietario-pagina-selos"), SELOS_TEO);
      await semEstouro(p);
      await semEstouro(pub);
      await pub.close();
    });

    test(`${largura} px — o anúncio do Teo: os selos dos dois cartões, todos com a frase`, async ({ browser }) => {
      const p = await browser.newPage();
      await p.setViewportSize({ width: largura, height: 900 });
      await p.goto(`/imoveis/${ids.imovel}`);
      await exigirSelosExplicados(p.getByTestId("sobre-proprietario").getByTestId("proprietario-selos"), [...SELOS_TEO, "Documento do imóvel conferido"]);
      // A faixa curta leva os 3 primeiros.
      await exigirSelosExplicados(p.getByTestId("faixa-selos"), SELOS_TEO);
      await semEstouro(p);
      await p.close();
    });

    test(`${largura} px — a candidatura da Ana: os selos dela, todos com a frase`, async ({ browser }) => {
      const p = await entrar(browser, teo.email, senha);
      await p.setViewportSize({ width: largura, height: 900 });
      await p.goto("/dashboard/leads");
      const cartao = p.locator('section[id^="candidato-"]');
      await expect(cartao).toHaveCount(1, { timeout: 20_000 });
      await exigirSelosExplicados(cartao.getByTestId("candidato-sinais"), ["E-mail confirmado", "Telefone verificado"]);
      await semEstouro(p);
    });
  }
});
