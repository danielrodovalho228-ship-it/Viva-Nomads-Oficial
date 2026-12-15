import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { esperarInicioDoPapel } from "../fixtures/menu-unico";

/**
 * Rodada da vigia 24/10 (Pista C): re-teste dos instáveis do #1230 (run 40072532185) e do #1232 (run 40075189536).
 * Rodada da vigia 24/10 (Pista C): confirmação dos merges no lab-crítico do bloco 19 (t354).
 * T318 — PAPEL-B: papel ativo com fonte única (profiles.papel_ativo) e troca explícita.
 *   1. troca pela Conta ("Usar este") grava, leva ao painel, sobrevive a recarregar e a outro aparelho (390 e 1280);
 *   2. uma sessão percorre as páginas do painel: o selo e a barra sempre batem com a página; páginas comuns mantêm o
 *      papel escolhido; abrir /dashboard/imoveis como morador desenha a página do dono pela URL e NÃO grava o papel
 *      (E548/E653: o papel nunca muda sozinho; antes, trocava e gravava);
 *   3. intenção salva depois na Conta não muda o papel ativo.
 * O menu do selo do topo (TrocaPapel) entra quando a Pista A trocar o link do PapelAtivo pelo componente (pedido no PR).
 */
const SAIDA = "tests/laboratorio/saida";

test.describe("T318 — papel ativo com fonte única (PAPEL-B)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  const senha = novaSenha();
  const conta = { email: `papel.t318.${novoSufixo()}@lab.vivanomads.test`, nome: "Paula Dois Papéis", role: "tenant" as const };
  const ids: Record<string, string> = {};

  const gravado = async () => (await adm().from("profiles").select("papel_ativo").eq("id", ids.conta).single()).data?.papel_ativo ?? null;
  // Asserção alterada (E1427, menu único, 11/12): o topo de abas do computador saiu (um menu só, na faixa). O papel ativo
  // fica na barra de baixo (data-papel), que está no DOM em todas as larguras (no computador, escondida por CSS).
  const selo = (p: Page) => p.locator('nav[data-testid="mu-barra"][data-papel]').first();

  async function abrir(browser: Browser, largura: number): Promise<Page> {
    const p = await entrar(browser, conta.email, senha);
    await p.setViewportSize({ width: largura, height: largura < 500 ? 844 : 900 });
    return p;
  }

  test.beforeAll(async () => {
    ids.conta = await criarConta(conta, senha);
    // Morador e proprietário na mesma conta: tem um anúncio publicado.
    ids.imovel = await criarImovelPronto(ids.conta, `Studio t318 ${novoSufixo()}`, { ativo: true });
    await adm().from("profiles").update({ papel_ativo: "morador", preferred_mode: "tenant" }).eq("id", ids.conta);
  });

  test.afterAll(async () => {
    await apagarContas([ids.conta]);
  });

  for (const largura of [390, 1280]) {
    test(`1. troca pela Conta grava, leva ao painel e sobrevive a recarregar e a outro aparelho (${largura})`, async ({ browser }) => {
      test.setTimeout(120_000);
      const alvo = largura === 390 ? "proprietario" : "morador";
      if (largura === 1280) await adm().from("profiles").update({ papel_ativo: "proprietario", preferred_mode: "owner" }).eq("id", ids.conta);
      const p = await abrir(browser, largura);
      await p.goto("/dashboard/conta/papeis", { waitUntil: "domcontentloaded" });
      const papeis = p.getByTestId("seus-papeis").filter({ visible: true });
      await expect(p.getByRole("heading", { name: "Como você usa a Viva" })).toBeVisible({ timeout: 20_000 });
      await expect(papeis.getByTestId(`usar-papel-${alvo}`)).toBeVisible({ timeout: 20_000 });
      await p.screenshot({ path: `${SAIDA}/t318-conta-papeis-${largura}.png`, fullPage: true });
      await papeis.getByTestId(`usar-papel-${alvo}`).click();
      await expect.poll(gravado, { timeout: 20_000 }).toBe(alvo);
      await p.waitForURL((u) => u.pathname === "/dashboard", { timeout: 20_000 });
      // ASSERÇÃO ALTERADA (E1495, Gerente 14/12 — menu único SEM troca de modo): o papel em uso vê-se no Início que abre;
      // as abas de trabalho são as da CONTA (a Paula tem anúncio: as do proprietário) e não mudam com a troca. Antes: a
      // barra de baixo levava o papel em uso (data-papel = alvo).
      await esperarInicioDoPapel(p, alvo);
      await expect(selo(p)).toHaveAttribute("data-papel", "proprietario", { timeout: 15_000 });
      await p.reload({ waitUntil: "domcontentloaded" });
      await esperarInicioDoPapel(p, alvo);
      await expect(selo(p)).toHaveAttribute("data-papel", "proprietario", { timeout: 15_000 });
      await p.context().close();
      // Outro aparelho (contexto novo, sem nada guardado): o mesmo papel.
      const outro = await abrir(browser, largura);
      await outro.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await esperarInicioDoPapel(outro, alvo);
      await expect(selo(outro)).toHaveAttribute("data-papel", "proprietario", { timeout: 20_000 });
      await outro.context().close();
    });
  }

  test("2. selo = barra = página numa sessão; página de outra área se desenha pela URL e não grava (E653); comuns mantêm o papel escolhido", async ({ browser }) => {
    test.setTimeout(180_000);
    await adm().from("profiles").update({ papel_ativo: "morador", preferred_mode: "tenant" }).eq("id", ids.conta);
    const p = await abrir(browser, 390);
    const roteiro: [string, "morador" | "proprietario"][] = [
      ["/dashboard", "morador"],
      ["/dashboard/favoritos", "morador"],
      ["/dashboard/mensagens", "morador"],
      // E548/E653: o papel nunca muda sozinho. Morador abrindo tela de dono: a página se desenha pela URL (selo e barra em
      // Proprietário) e NADA é gravado; ao sair dela, as páginas comuns voltam ao papel escolhido.
      ["/dashboard/imoveis", "proprietario"],
      ["/dashboard", "morador"],
      ["/dashboard/mensagens", "morador"],
      ["/dashboard/conta", "morador"],
      ["/dashboard/buscas", "morador"],
      ["/dashboard", "morador"],
    ];
    for (const [rota, papel] of roteiro) {
      await p.goto(rota, { waitUntil: "domcontentloaded" });
      // ASSERÇÃO ALTERADA (E1495, Gerente 14/12 — menu único SEM troca de modo): as abas são as da CONTA em todas as
      // páginas (as do proprietário: a Paula tem anúncio); o papel escolhido vê-se no Início. Antes: a barra seguia a área
      // da página e o papel escolhido (data-papel = papel do roteiro).
      await expect(selo(p), rota).toHaveAttribute("data-papel", "proprietario", { timeout: 20_000 });
      const barra = p.locator("nav[data-papel]").filter({ visible: true });
      if (await barra.count()) await expect(barra.first(), rota).toHaveAttribute("data-papel", "proprietario");
      if (rota === "/dashboard") await esperarInicioDoPapel(p, papel);
      if (rota === "/dashboard/imoveis") {
        // Espera a tela assentar (as gravações da casca, se houvesse, sairiam aqui) e confere o banco: segue "morador".
        await p.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
        expect(await gravado(), "abrir a página do dono não grava o papel").toBe("morador");
        await p.screenshot({ path: `${SAIDA}/t318-imoveis-troca-390.png` });
      }
    }
    await expect.poll(gravado, { timeout: 20_000 }).toBe("morador");
    await p.context().close();
  });

  test("3. intenção salva depois não muda o papel ativo", async ({ browser }) => {
    test.setTimeout(120_000);
    await adm().from("profiles").update({ papel_ativo: "proprietario", preferred_mode: "owner", intencao: ["anunciar"] }).eq("id", ids.conta);
    const p = await abrir(browser, 1280);
    await p.goto("/dashboard/conta/papeis", { waitUntil: "domcontentloaded" });
    // A3 (perfil-03): os cartões gravam a cada toque — liga "Quero morar" e desliga "Quero anunciar".
    await p.getByTestId("papel-morar-toggle").click({ timeout: 20_000 });
    await expect(p.getByTestId("papeis-preferencias")).toContainText("Preferências salvas");
    await p.getByTestId("papel-anunciar-toggle").click();
    await expect.poll(async () => (await adm().from("profiles").select("intencao").eq("id", ids.conta).single()).data?.intencao, { timeout: 15_000 }).toEqual(["morar"]);
    expect(await gravado()).toBe("proprietario");
    await p.reload({ waitUntil: "domcontentloaded" });
    await expect(selo(p)).toHaveAttribute("data-papel", "proprietario", { timeout: 15_000 });
    await p.context().close();
  });
});
