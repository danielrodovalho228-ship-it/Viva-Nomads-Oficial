import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, apagarContas, criarConta, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirGrupo, abrirMenu, abrirMinhaConta, destinoDoMenu, faixa, painelDoMenu } from "../fixtures/menu-unico";

/*
  T745 — E185 (vigia, 31/10), pacote de menus aprovado (docs/e176-menus-spec.md), morador a 1280 e 390:
   1. "Ajuda" tem UM destino: o "Ajuda" do menu abre a Ajuda da Conta (/dashboard/conta/ajuda), a mesma da Conta.
   2. "Sair" uma vez no total (E312, QA 31/10): o do menu, em toda tela — inclusive a Ajuda, que não tem o botão próprio.
   3. "Notificações" é uma página só (/dashboard/notificacoes) e aparece UMA vez no menu (na Conta).
  Asserção alterada (E1427, menu único, 11/12): o avatar com o menu da Conta (D2) saiu nas duas larguras, e a aba Conta da
  barra de baixo (E1404) também. Ajuda, Sair e Notificações vivem no menu único (≡ da faixa); o sino fica na faixa.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const morador = { email: `mor.t745.${sufixo}@lab.vivanomads.test`, nome: "Rita Menus", role: "tenant" as const };
const ids: { morador?: string } = {};

test.describe("T745 — E185: Ajuda com um destino, Sair uma vez, Notificações uma página", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 120_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  test.beforeAll(async () => {
    ids.morador = await criarConta(morador, senha);
  });
  test.afterAll(async () => {
    await apagarContas([ids.morador]);
  });

  for (const largura of [1280, 390] as const) {
    test(`${largura} px`, async ({ browser }) => {
      const p = await entrar(browser, morador.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await expect(faixa(p)).toBeVisible({ timeout: 30_000 });

      // 1. "Ajuda": um destino no menu.
      // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): antes, o item
      // "Ajuda" (a Ajuda da Conta, /dashboard/conta/ajuda), uma vez. Agora a ajuda do menu é "Fale com a Viva"
      // (/ajuda/fale-com-a-viva), uma vez, e a Ajuda da Conta não é uma segunda porta no menu (contagem 0).
      // Asserção alterada (E1427 produção, Gerente 12/12, mapa dos destinos): "Fale com a Viva" cai na tela 15
      // (/dashboard/fale-com-a-viva), uma vez — a mesma contagem.
      // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12): "Fale com a Viva" mora no grupo Ajuda (um grupo aberto de cada vez):
      // primeiro a Conta (Notificações), depois a Ajuda, onde "Fale com a Viva" aparece uma vez.
      let painel = await abrirMenu(p);
      const ajuda = painel.locator('[data-href="/dashboard/fale-com-a-viva"]');
      // 3. Notificações: um destino só no menu (a folha da Conta), a página única.
      await painel.getByTestId("mu-grupo-conta").click();
      await expect(destinoDoMenu(p, "/dashboard/notificacoes")).toHaveCount(1);
      await painel.getByTestId("mu-grupo-ajuda").click();
      await expect(ajuda).toHaveCount(1);
      await expect(painel.getByText(/^Fale com a Viva$/)).toHaveCount(1);
      await expect(painel.locator('[data-href="/dashboard/conta/ajuda"]')).toHaveCount(0);
      await ajuda.click();
      // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): antes, a tela
      // /dashboard/conta/ajuda (tela-ajuda, sem ajuda-sair); agora a página Fale com a Viva — também sem "Sair" próprio,
      // provado logo abaixo (nenhum "Sair" visível antes de abrir o ≡).
      // Asserção alterada (E1427 produção, Gerente 12/12, mapa dos destinos): a tela 15 (tela-fale), também sem "Sair" próprio.
      await expect(p).toHaveURL(/\/dashboard\/fale-com-a-viva/, { timeout: 30_000 });
      await expect(p.getByTestId("tela-fale")).toBeVisible();
      await expect(p.getByTestId("ajuda-sair")).toHaveCount(0);
      await expect(painelDoMenu(p)).toBeHidden();

      // 2. Na Ajuda: o "Sair" é o do menu — uma vez só na tela.
      await expect(p.getByText(/^Sair( da conta)?$/).filter({ visible: true })).toHaveCount(0);
      painel = await abrirMenu(p);
      await expect(painel.getByTestId("mu-sair")).toHaveText(/Sair/);
      await expect(p.getByText(/^Sair( da conta)?$/).filter({ visible: true })).toHaveCount(1);
      await p.screenshot({ path: `${SAIDA}/t745-ajuda-menu-${largura}.png` });
      await p.keyboard.press("Escape");
      await expect(painel).toBeHidden();

      // Asserção alterada (E1427 atualizado, Gerente 12/12): a Ajuda do menu é agora Fale com a Viva, página pública sem o
      // menu lateral da Conta; a prova do link da Conta para Notificações passa para Configurações (/dashboard/conta), a
      // tela da Conta que o menu abre — mesma contagem (1 no computador, 0 no celular).
      // Asserção alterada (E1427 produção, Gerente 12/12, mapa dos destinos): Configurações é a tela 17, fora da
      // Conta; a Conta abre pela foto da faixa (Perfil no computador, a lista das seções no celular) — mesma contagem.
      await abrirMinhaConta(p);
      // E444 item 3: o sino é BOTÃO na faixa (abre o painel dos avisos, com "Ver todas" para a página) — não é link.
      // E464: o sino fica também nas telas da Conta. No computador, o menu lateral da Conta tem o seu link para a página.
      await expect(faixa(p).getByTestId("sino-faixa")).toBeVisible();
      const notif = p.locator('a[href="/dashboard/notificacoes"]').filter({ visible: true });
      // Asserção alterada (E1427 produção): no celular, a Conta abre agora de facto na lista das seções (antes, o "≡ →
      // Configurações" não esperava a chegada e a contagem 0 lia ainda a tela de antes). A lista tem a sua linha para a
      // página única das Notificações, como o menu lateral do computador: a mesma prova nas duas larguras — um link só,
      // o da Conta.
      // Asserção alterada (cura da casca da Conta, SEQ-1): antes, a 1280, o link único era o item do menu lateral. O menu
      // lateral saiu: no Perfil (onde a foto leva no computador) não fica link nenhum para a página fora do menu; o
      // link único das Notificações no computador é a folha do grupo Conta do menu único.
      if (largura === 1280) {
        await expect(notif).toHaveCount(0);
        await expect(p.getByTestId("conta-menu-lateral")).toHaveCount(0);
        await abrirMenu(p);
        await expect((await abrirGrupo(p, "conta")).locator('a[href="/dashboard/notificacoes"]')).toHaveCount(1);
        await p.keyboard.press("Escape");
      } else {
        await expect(notif).toHaveCount(1);
        await expect(p.getByTestId("conta-menu").locator('a[href="/dashboard/notificacoes"]').filter({ visible: true })).toHaveCount(1);
      }
      await p.context().close();
    });
  }
});
