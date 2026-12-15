import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { cobrarCascaSemLateral, faixa, sairPeloMenu } from "../fixtures/menu-unico";

// Regressão dos merges #1472–#1479 (Pista C, 29/10): mexido pelos merges e pulado pelo teto da suíte completa; roda no portão do PR.
/**
 * T375 — CONTA-A A8 (mockup perfil-08): Conta › Ajuda.
 *   1. Um cartão com Central de ajuda, Fale com a Viva, Termos de uso e Política de privacidade, nessa ordem, cada um
 *      com o seu destino; o rodapé "Viva Nomads · Uberlândia, MG". 1280 e 390, com prints. E312 (31/10): sem o botão
 *      "Sair da conta" na tela — o "Sair" é o do menu da Conta.
 *   2. O "Sair" do menu da Conta, aberto na Ajuda, encerra a sessão.
 *   3. "Sair da Viva" (pausar/apagar) é a subtela /dashboard/conta/excluir, com Privacidade ativa no menu.
 */
const SAIDA = "tests/laboratorio/saida";
const LINKS = [
  ["central", "Central de ajuda", "/ajuda"],
  ["fale", "Fale com a Viva", "/ajuda/fale-com-a-viva"], // E84: página própria
  ["termos", "Termos de uso", "/termos"],
  ["privacidade", "Política de privacidade", "/privacidade"],
] as const;

test.describe("T375 — CONTA-A A8: Ajuda (perfil-08)", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  const senha = novaSenha();
  const conta = { email: `inq.t368.${novoSufixo()}@lab.vivanomads.test`, nome: "Marina Alves", role: "tenant" as const };
  let id = "";
  async function como(browser: Browser, w: number): Promise<Page> {
    const p = await entrar(browser, conta.email, senha);
    await p.setViewportSize({ width: w, height: w === 1280 ? 900 : 844 });
    return p;
  }
  test.beforeAll(async () => {
    id = await criarConta(conta, senha);
  });
  test.afterAll(async () => {
    await apagarContas([id]);
  });

  for (const w of [1280, 390]) {
    test(`1. a ${w} px: contato em destaque, as linhas com descrição, Sair no cartão e o fechamento`, async ({ browser }) => {
      const p = await como(browser, w);
      await p.goto("/dashboard/conta/ajuda", { waitUntil: "domcontentloaded" });
      await p.getByTestId("tela-ajuda").waitFor();
      await expect(p.locator("h1:visible")).toHaveText("Ajuda");
      // E71: "Fale com a Viva" é o cartão em destaque (foto carregando + a frase do atendimento), primeiro na tela.
      const contato = p.getByTestId("ajuda-contato");
      // ASSERÇÃO ALTERADA (E1385, ORDEM-DUET-2258): a frase do assistente sem o "24 h" de atendimento.
      await expect(contato).toContainText("O Assistente Viva responde a qualquer hora. Quando o seu caso precisa de uma pessoa da equipe, mostramos o prazo de resposta.");
      const foto = contato.getByTestId("cartao-foto").locator("img");
      await expect.poll(() => foto.evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0), { timeout: 15_000 }).toBe(true);
      const links = p.getByTestId("tela-ajuda").locator('a[data-testid^="ajuda-link-"]');
      await expect(links).toHaveCount(4);
      const ordem = [LINKS[1], LINKS[0], LINKS[2], LINKS[3]];
      for (const [i, [chave, rotulo, href]] of ordem.entries()) {
        const l = links.nth(i);
        await expect(l).toHaveAttribute("data-testid", `ajuda-link-${chave}`);
        await expect(l).toContainText(chave === "fale" ? "Falar com a Viva" : rotulo);
        await expect(l).toHaveAttribute("href", href);
      }
      // E71: cada linha com a sua descrição; foto só no contato.
      await expect(p.getByTestId("ajuda-desc-central")).toHaveText("Guias e respostas rápidas");
      await expect(p.getByTestId("ajuda-desc-termos")).toHaveText("As regras da plataforma");
      await expect(p.getByTestId("ajuda-desc-privacidade")).toHaveText("Seus dados, suas regras");
      await expect(p.getByTestId("tela-ajuda").getByTestId("cartao-foto")).toHaveCount(1);
      // E312: sem "Sair da conta" na tela (o do menu da Conta basta); a tela fecha na linha institucional, sem vão.
      await expect(p.getByTestId("ajuda-sair")).toHaveCount(0);
      await expect(p.getByTestId("conta-fechamento")).toHaveText("Viva Nomads · Uberlândia, MG");
      // E493: a Ajuda não está na lista da Conta. Asserção alterada (cura da casca da Conta, SEQ-1): antes, a 1280, a
      // lateral visível e sem o item da Ajuda; a lateral saiu de toda a Conta: agora, nenhuma lateral (nem item da Ajuda).
      if (w === 1280) {
        await cobrarCascaSemLateral(p, "ajuda");
        await expect(p.getByTestId("conta-menu-ajuda")).toHaveCount(0);
      }
      else await expect(p.getByTestId("conta-voltar")).toBeVisible();
      expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      await p.screenshot({ path: `${SAIDA}/t375-ajuda-${w}.png`, fullPage: true });
      await p.context().close();
    });
  }

  test("3. Sair da Viva é a subtela de Privacidade (/dashboard/conta/excluir)", async ({ browser }) => {
    const p = await como(browser, 1280);
    await p.goto("/dashboard/conta/excluir", { waitUntil: "domcontentloaded" });
    await expect(p.locator("h1:visible")).toHaveText("Sair da Viva");
    // Asserção alterada (cura da casca da Conta, SEQ-1): antes, o item Privacidade ativo no menu lateral; agora a casca
    // diz a secção (Privacidade), sem menu lateral.
    await cobrarCascaSemLateral(p, "privacidade");
    await expect(p.getByTestId("sair-da-viva")).toBeVisible();
    await p.context().close();
  });

  test("2. o Sair do menu da Conta, na Ajuda, encerra a sessão", async ({ browser }) => {
    const p = await como(browser, 390);
    await p.goto("/dashboard/conta/ajuda", { waitUntil: "domcontentloaded" });
    // Asserção alterada (E1427, menu único, 11/12): o Sair vive no menu (≡ da faixa), no fim do painel.
    await expect(faixa(p)).toBeVisible({ timeout: 30_000 });
    await sairPeloMenu(p);
    // O "Sair" do menu da Conta encerra a sessão e sai do painel (vai para "/"; o guarda pode levar a /auth).
    await p.waitForURL((u) => !u.pathname.startsWith("/dashboard"), { timeout: 30_000 });
    await p.goto("/dashboard/conta/ajuda", { waitUntil: "domcontentloaded" });
    await expect(p).toHaveURL(/\/auth/);
    await p.context().close();
  });
});
