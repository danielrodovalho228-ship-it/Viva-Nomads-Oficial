import { test, expect, type Browser } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2496 — E1486, peça 1: o primeiro acesso em dois cartões, um toque (mockup mockups-onboarding-primeiro-acesso.html,
  versão 2). Na tela real, com conta nova sem intenção:
    A. saudação com o primeiro nome, a promessa, os dois cartões com o sinal de confiança, sem serviços e sem
       "Continuar"; o link do avaliador; 390 e 1280 sem rolagem lateral (capturas);
    B. "Quero morar" → a busca na cidade atendida, grava ["morar"] e o modo morador;
    C. "Tenho um imóvel" → o cadastro na etapa 1 (Tipo), com a saída que guarda o rascunho à vista;
    D. "Agora não" → a busca, grava a resposta vazia;
    E. destino pendente (entrou a meio de uma ação) salta a tela e não grava nada;
    F. sem nome no login, "Olá.".
  Só no laboratório (contas de teste).
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const SAIDA = "test-results/t2496";
const ids: string[] = [];

async function contaNova(quem: string, nome: string) {
  const email = `${quem}.t2496.${sufixo}@lab.vivanomads.test`;
  const id = await criarConta({ email, nome, role: "tenant" }, senha);
  ids.push(id);
  const { error } = await adm().from("profiles").update({ intencao: null, papel_ativo: null, preferred_mode: null }).eq("id", id);
  if (error) throw error;
  return { id, email };
}
const perfil = async (id: string) => (await adm().from("profiles").select("intencao, preferred_mode").eq("id", id).single()).data as { intencao: string[] | null; preferred_mode: string | null };

async function buscaAtendida(): Promise<string> {
  const { data } = await adm().from("cidades_liberadas").select("cidade, liberada");
  const liberadas = (data ?? []).filter((c) => c.liberada);
  return liberadas.length === 1 ? `/buscar?cidade=${encodeURIComponent(liberadas[0].cidade as string)}` : "/buscar";
}

async function naTela(browser: Browser, email: string, largura = 390, altura = 844, destino?: string) {
  const page = await entrar(browser, email, senha);
  await page.setViewportSize({ width: largura, height: altura });
  await page.goto(destino ? `/auth/intencao?redirect=${encodeURIComponent(destino)}` : "/auth/intencao", { waitUntil: "domcontentloaded" });
  return page;
}

test.describe("T2496 — E1486 peça 1: primeiro acesso em dois cartões @chave-build", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (contas de teste).");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  for (const [largura, altura] of [
    [390, 844],
    [1280, 800],
  ] as const) {
    test(`A. a tela como no mockup (${largura} px)`, async ({ browser }) => {
      const c = await contaNova(`tela${largura}`, "Daniel Primeiroacesso Teste");
      const page = await naTela(browser, c.email, largura, altura);
      const tela = page.getByTestId("tela-intencao");
      await expect(tela).toBeVisible({ timeout: 20_000 });
      await expect(tela.getByTestId("intencao-selo")).toHaveText("Primeiro acesso");
      await expect(tela.getByTestId("intencao-saudacao")).toHaveText("Olá, Daniel.");
      await expect(tela.getByTestId("intencao-promessa")).toHaveText("Moradia mobiliada de 1 a 6 meses, com contrato.");
      await expect(tela.getByText("O que você quer fazer na Viva?")).toBeVisible();
      await expect(tela.getByTestId("intencao-morar")).toContainText("Quero morar");
      await expect(tela.getByTestId("intencao-morar")).toContainText("Taxa da Viva para você: R$ 0. Contrato digital e caução com regra fixa.");
      await expect(tela.getByTestId("intencao-morar")).toContainText("Ir para a busca");
      await expect(tela.getByTestId("intencao-anunciar")).toContainText("Tenho um imóvel");
      await expect(tela.getByTestId("intencao-anunciar")).toContainText("Cadastro grátis. Você só paga a taxa quando aluga.");
      await expect(tela.getByTestId("intencao-anunciar")).toContainText("Anunciar o meu imóvel");
      await expect(tela.getByTestId("intencao-servicos")).toHaveCount(0);
      await expect(tela.getByText("Presto serviços")).toHaveCount(0);
      await expect(tela.getByRole("button", { name: /Continuar/ })).toHaveCount(0);
      await expect(tela.getByText("Pode mudar quando quiser, em Conta.")).toBeVisible();
      await expect(tela.getByTestId("intencao-agora-nao")).toHaveText("Agora não");
      await expect(tela.getByTestId("intencao-avaliador")).toHaveAttribute("href", "/parceiros/avaliadores");
      await expect(tela.getByText("É avaliador de imóveis?")).toBeVisible();
      if (largura >= 1024) {
        await expect(tela.getByTestId("intencao-painel")).toBeVisible();
        await expect(tela.getByTestId("intencao-painel")).toContainText("Bem-vindo à Viva.");
        await expect(tela.getByTestId("intencao-foto")).toBeHidden();
      } else {
        await expect(tela.getByTestId("intencao-painel")).toBeHidden();
        await expect(tela.getByTestId("intencao-foto")).toBeVisible();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      await page.screenshot({ path: `${SAIDA}/t2496-primeiro-acesso-${largura}.png`, fullPage: true });
      // Só ver a tela não grava nada.
      expect((await perfil(c.id)).intencao).toBeNull();
      await page.context().close();
    });
  }

  test("B. Quero morar → a busca na cidade atendida; grava morar e o modo morador", async ({ browser }) => {
    const c = await contaNova("morar", "Marta Morar Teste");
    const page = await naTela(browser, c.email);
    const alvo = new URL(await buscaAtendida(), "https://lab.invalid");
    await page.getByTestId("intencao-morar").click();
    await page.waitForURL((u) => u.pathname === "/buscar", { timeout: 30_000 });
    expect(new URL(page.url()).search).toBe(alvo.search);
    await expect.poll(async () => perfil(c.id), { timeout: 20_000 }).toEqual({ intencao: ["morar"], preferred_mode: "tenant" });
    await page.context().close();
  });

  test("C. Tenho um imóvel → o cadastro na etapa 1 (Tipo), com a saída que guarda o rascunho", async ({ browser }) => {
    const c = await contaNova("imovel", "Ivo Imovel Teste");
    const page = await naTela(browser, c.email);
    await page.getByTestId("intencao-anunciar").click();
    await page.waitForURL((u) => u.pathname === "/dashboard/imoveis/novo", { timeout: 30_000 });
    await expect(page.getByTestId("v2-tipo-apartamento")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("assistente-sair")).toBeVisible();
    await expect(page.getByTestId("assistente-sair")).toHaveAttribute("title", "Seu rascunho fica salvo.");
    await expect.poll(async () => (await perfil(c.id)).intencao, { timeout: 20_000 }).toEqual(["anunciar"]);
    expect((await perfil(c.id)).preferred_mode).toBe("owner");
    await page.screenshot({ path: `${SAIDA}/t2496-cadastro-etapa1-390.png` });
    await page.context().close();
  });

  test("D. Agora não → a busca; grava a resposta vazia (não pergunta de novo)", async ({ browser }) => {
    const c = await contaNova("agoranao", "Ana Agoranao Teste");
    const page = await naTela(browser, c.email);
    await page.getByTestId("intencao-agora-nao").click();
    await page.waitForURL((u) => u.pathname === "/buscar", { timeout: 30_000 });
    await expect.poll(async () => (await perfil(c.id)).intencao, { timeout: 20_000 }).toEqual([]);
    await page.goto("/auth/intencao", { waitUntil: "domcontentloaded" });
    await page.waitForURL((u) => u.pathname === "/dashboard", { timeout: 30_000 });
    await page.context().close();
  });

  test("E. destino pendente (entrou a meio de uma ação) salta a tela e não grava nada", async ({ browser }) => {
    const c = await contaNova("pendente", "Paulo Pendente Teste");
    const page = await naTela(browser, c.email, 390, 844, "/pedidos/novo");
    // Com sessão, "/pedidos/novo" abre o pedido dentro do painel (E1391 D4): o que conta é chegar à ação, sem a tela.
    await page.waitForURL((u) => u.pathname.endsWith("/pedidos/novo"), { timeout: 30_000 });
    await expect(page.getByTestId("tela-intencao")).toHaveCount(0);
    expect((await perfil(c.id)).intencao).toBeNull();
    await page.context().close();
  });

  test("F. sem nome no login, a saudação é 'Olá.'", async ({ browser }) => {
    const c = await contaNova("semnome", "");
    await adm().auth.admin.updateUserById(c.id, { user_metadata: { full_name: "" } });
    const page = await naTela(browser, c.email);
    await expect(page.getByTestId("intencao-saudacao")).toHaveText("Olá.", { timeout: 20_000 });
    await page.context().close();
  });
});
