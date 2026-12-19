import { test, expect, type Browser, type Page } from "@playwright/test";
import { cobrarCascaSemLateral, itemAtualNoMenu } from "../fixtures/menu-unico";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/**
 * Rodada da vigia 24/10 (Pista C): confirmação dos merges no lab-crítico do bloco 19 (t354).
 * T365 — CONTA-A, A1 (sequência-mestre; mockup perfil-01 aprovado em 23/10): a Conta em oito telas.
 *   1. Computador (1280): /dashboard/conta abre a tela Perfil na casca — sem menu lateral (cura da casca da Conta,
 *      SEQ-1; antes, o menu lateral "Conta" com as seções e a ativa numa pílula verde); no menu único aberto, o cartão
 *      do Perfil é o atual; fundo areia; UM H1 visível ("Perfil", na coluna da direita, acima do
 *      espelho); cartão "Foto do perfil" com Nome completo / Sobre você / Cidade e "Salvar alterações"; o espelho à direita.
 *   2. Cada seção é a sua tela (/dashboard/conta/<seção>), com o seu H1; /seguranca e /excluir são subtelas de
 *      Privacidade (A8).
 *   3. Celular (390): /dashboard/conta é o menu (H1 "Conta"); Perfil abre com "‹ Conta" e o "Salvar alterações" preso
 *      no fim; nada passa da largura da tela.
 *   4. Salvar: nome, frase e idiomas (toggle E56) ficam depois de recarregar e o espelho mostra a frase.
 * Prints: tests/laboratorio/saida/t365-<tela>-<largura>.png.
 */
const SAIDA = "tests/laboratorio/saida";
// E166: o fundo da Conta é o clean do Início do proprietário (antes, areia #f7f2ea).
const AREIA = "rgb(247, 247, 247)";
// Cura da casca da Conta (SEQ-1): a ORDEM do menu lateral e o seu hrefSecao saíram com ele (a lista da Conta no celular
// é a do t403 e das travas de secoes.ts).

test.describe("T365 — CONTA-A A1: casca da Conta e a tela Perfil (perfil-01)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  const senha = novaSenha();
  const sufixo = novoSufixo();
  const inq = { email: `inq.t365.${sufixo}@lab.vivanomads.test`, nome: "Lia Moura", role: "tenant" as const };
  const ids: Record<string, string> = {};

  async function como(browser: Browser, w: number): Promise<Page> {
    const p = await entrar(browser, inq.email, senha);
    await p.setViewportSize({ width: w, height: w === 1280 ? 900 : 844 });
    return p;
  }

  async function printInteiro(p: Page, nome: string) {
    // No computador o painel rola DENTRO da coluna: solta a rolagem para o print pegar a página inteira.
    await p.evaluate(() => {
      for (let el = document.querySelector("main") as HTMLElement | null; el && el !== document.body; el = el.parentElement) {
        el.style.height = "auto";
        el.style.maxHeight = "none";
        el.style.overflow = "visible";
      }
    });
    await p.screenshot({ path: `${SAIDA}/t365-${nome}.png`, fullPage: true });
  }

  const h1Visiveis = (p: Page) => p.locator("h1:visible");

  test.beforeAll(async () => {
    ids.inq = await criarConta(inq, senha);
  });
  test.afterAll(async () => {
    await apagarContas([ids.inq]);
  });

  // Asserção alterada (cura da casca da Conta, SEQ-1): antes, a casca com o menu lateral das seções (na ordem, sem a
  // Ajuda) e o Perfil o único item ativo, pintado. O menu lateral saiu: agora, nenhum menu lateral, a casca na secção
  // Perfil e, no menu único aberto, o cartão do Perfil o único atual. A lista do menu é das travas do E1427.
  test("1. 1280: casca sem menu lateral, fundo areia, um H1 e o Perfil com o espelho à direita", async ({ browser }) => {
    const p = await como(browser, 1280);
    await p.goto("/dashboard/conta", { waitUntil: "domcontentloaded" });
    await p.getByTestId("perfil-cartao").waitFor();

    await cobrarCascaSemLateral(p, "perfil");
    expect(await itemAtualNoMenu(p)).toBe("perfil");

    await expect(h1Visiveis(p)).toHaveCount(1);
    await expect(h1Visiveis(p)).toHaveText("Perfil");
    await expect(p.locator("[data-painel-main]")).toHaveCSS("background-color", AREIA);

    // Cartão da foto + campos + um "Salvar alterações" visível.
    const cartao = p.getByTestId("perfil-cartao");
    await expect(cartao.getByRole("heading", { name: "Foto do perfil" })).toBeVisible();
    await expect(cartao.getByText("Nome completo")).toBeVisible();
    await expect(cartao.getByText("Sobre você", { exact: true })).toBeVisible();
    await expect(p.getByTestId("perfil-salvar")).toBeVisible();
    await expect(p.getByTestId("perfil-salvar-celular")).toBeHidden();

    // Espelho na coluna da direita (à direita do cartão), um só visível.
    const espelho = p.locator('[data-testid="espelho-perfil"]:visible');
    await expect(espelho).toHaveCount(1);
    const e = (await espelho.boundingBox())!;
    const c = (await cartao.boundingBox())!;
    expect(e.x).toBeGreaterThan(c.x + c.width - 1);
    // Asserção alterada (E1494, 14/12): MU-8, "você" em vez de "te vê".
    await expect(espelho).toContainText("É assim que o proprietário vê você quando pede para morar");

    // Opcionais fechados sem dados (E56).
    await expect(p.getByTestId("pets-toggle-bloco-toggle")).toHaveAttribute("aria-checked", "false");
    await expect(p.getByTestId("idiomas-toggle-bloco-toggle")).toHaveAttribute("aria-checked", "false");

    await printInteiro(p, "perfil-1280");
    await p.context().close();
  });

  test("2. 1280: cada seção é a sua tela, com o seu H1 e a pílula no lugar; endereços antigos", async ({ browser }) => {
    const p = await como(browser, 1280);
    // Asserção alterada (cura da casca da Conta, SEQ-1): antes, chegava-se a Dados pelo item do menu lateral e o item
    // ficava ativo; o menu lateral saiu: vai-se pelo endereço e a casca diz a secção (sem menu lateral).
    await p.goto("/dashboard/conta/dados", { waitUntil: "domcontentloaded" });
    await expect(p).toHaveURL(/\/dashboard\/conta\/dados$/);
    // Asserção alterada (CC-4b, seguimento da casca da Conta, coordenador 16/12): o título de Dados é "Dados", lido de secoes.ts (antes "Meus dados", escrito na página). Mesma igualdade exata.
    await expect(h1Visiveis(p)).toHaveText("Dados");
    await cobrarCascaSemLateral(p, "dados");

    const titulos: Record<string, string> = {
      avaliacoes: "Avaliações",
      papeis: "Como você usa a Viva",
      privacidade: "Privacidade",
      notificacoes: "Notificações",
      pagamentos: "Pagamentos",
      ajuda: "Ajuda",
    };
    for (const [s, t] of Object.entries(titulos)) {
      await p.goto(`/dashboard/conta/${s}`, { waitUntil: "domcontentloaded" });
      await expect(h1Visiveis(p), s).toHaveText(t);
      // Ajuda fica fora do menu (E493) e Avaliações mora em /dashboard/avaliacoes, fora da casca da Conta (E176): sem pílula.
      if (s === "ajuda" || s === "avaliacoes") continue;
      await cobrarCascaSemLateral(p, s); // Asserção alterada (cura da casca, SEQ-1): antes, o item ativo do menu lateral.
    }
    // E176 (parte 2): "Segurança e verificações" é item próprio da Conta.
    await p.goto("/dashboard/conta/seguranca", { waitUntil: "domcontentloaded" });
    await expect(h1Visiveis(p)).toHaveText("Segurança e verificações");
    await cobrarCascaSemLateral(p, "seguranca"); // Asserção alterada (cura da casca, SEQ-1): antes, o item ativo do menu lateral.
    await p.goto("/dashboard/conta/excluir", { waitUntil: "domcontentloaded" });
    await expect(h1Visiveis(p)).toHaveText("Sair da Viva");
    await cobrarCascaSemLateral(p, "privacidade"); // Asserção alterada (cura da casca, SEQ-1): antes, o item ativo do menu lateral.
    // E176 (parte 2): a subtela tem "← Privacidade" no topo, também no computador.
    await expect(p.getByTestId("voltar-lista")).toHaveText("← Privacidade");
    await expect(p.getByTestId("voltar-lista")).toHaveAttribute("href", "/dashboard/conta/privacidade");
    await expect(p.getByTestId("sair-da-viva")).toBeVisible();
    await p.goto("/dashboard/conta/privacidade", { waitUntil: "domcontentloaded" });
    await printInteiro(p, "privacidade-1280");
    await p.context().close();
  });

  test("3. 390: menu da Conta → Perfil com '‹ Conta', um H1 e o salvar preso; sem rolagem para o lado", async ({ browser }) => {
    const p = await como(browser, 390);
    // Toca depois de a página assentar: as leituras do painel (Server Actions) entram na mesma fila da navegação.
    await p.goto("/dashboard/conta", { waitUntil: "networkidle" });
    await p.getByTestId("conta-menu").waitFor();
    await expect(h1Visiveis(p)).toHaveCount(1);
    await expect(h1Visiveis(p)).toHaveText("Conta");
    await printInteiro(p, "menu-390");

    await p.getByTestId("conta-menu").getByRole("link", { name: /^Perfil/ }).click();
    await expect(p).toHaveURL(/\/dashboard\/conta\/perfil$/);
    await p.getByTestId("perfil-cartao").waitFor();
    await expect(p.getByTestId("conta-voltar")).toBeVisible();
    await expect(h1Visiveis(p)).toHaveCount(1);
    await expect(h1Visiveis(p)).toHaveText("Perfil");
    await expect(p.getByTestId("perfil-salvar-celular")).toBeVisible();
    await expect(p.getByTestId("perfil-salvar")).toBeHidden();
    await expect(p.locator('[data-testid="espelho-perfil"]:visible')).toHaveCount(1);
    const larg = await p.evaluate(() => document.documentElement.scrollWidth);
    expect(larg).toBeLessThanOrEqual(390);
    await printInteiro(p, "perfil-390");

    await p.getByTestId("conta-voltar").click();
    await expect(p).toHaveURL(/\/dashboard\/conta$/);
    await p.context().close();
  });

  test("4. 1280: salvar nome, frase e idiomas; fica depois de recarregar e o espelho mostra a frase", async ({ browser }) => {
    const p = await como(browser, 1280);
    await p.goto("/dashboard/conta/perfil", { waitUntil: "domcontentloaded" });
    await p.getByTestId("perfil-cartao").waitFor();
    const frase = "Arquiteta, tranquila e organizada.";
    await p.getByTestId("perfil-nome").fill("Lia Moura Costa");
    await p.locator("#perfil-bio").fill(frase);
    await p.getByTestId("idiomas-toggle-bloco-toggle").click();
    await p.getByRole("group", { name: "Idiomas" }).getByRole("button", { name: /Inglês/ }).click();
    await p.getByTestId("perfil-salvar").click();
    await expect(p.getByTestId("perfil-salvar-msg")).toBeVisible();
    await expect(p.locator('[data-testid="espelho-sobre"]:visible')).toContainText(frase);

    await p.reload({ waitUntil: "domcontentloaded" });
    await p.getByTestId("perfil-cartao").waitFor();
    await expect(p.getByTestId("perfil-nome")).toHaveValue("Lia Moura Costa");
    await expect(p.locator("#perfil-bio")).toHaveValue(frase);
    await expect(p.getByTestId("idiomas-toggle-bloco-toggle")).toHaveAttribute("aria-checked", "true");
    await expect(p.locator('[data-testid="espelho-nome"]:visible')).toHaveText("Lia Moura Costa");
    await p.context().close();
  });
});
