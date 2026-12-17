import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, entrarNaPagina } from "../fixtures/laboratorio";
import { abrirConfiguracoes, abrirConta, abrirGrupo, barraDeBaixo, destinoDoMenu, faixa, painelDoMenu, sinoDaFaixa, INICIO } from "../fixtures/menu-unico";

/*
  T2389 — E1404 (Daniel, 11/12): no celular a barra do topo sai; a página abre direto no conteúdo. A 6.ª aba da barra de baixo
  é "Entrar" (visitante) ou "Conta" (com sessão), e com 6 abas os nomes curtos "Chat" e "Interesse". No tablet e no
  computador o topo fica. Na Busca, a faixa encosta no topo. Contas da massa da varredura no laboratório.
  Asserção alterada (E1461, Daniel 12/12 — "no site retornar aquele menu que estava antes"): o topo VOLTA ao celular, como
  antes do E1404 (logo e ☰ no público; logo, sino e avatar no painel). A barra de baixo fica como o E1404 a deixou (6 abas,
  Chat, Entrar/Conta). As asserções da ausência do topo a 390 passam a afirmar a presença; a busca volta a vir depois do
  título; a faixa da Busca prende-se abaixo do topo.
  Asserção alterada (E1427, menu único, Daniel 11/12): COM SESSÃO a barra de baixo fica só com os 5 botões de trabalho,
  com os nomes inteiros, sem a aba Conta. SEM SESSÃO nada muda (E1461, 12/12: 6 abas, "Chat" e "Entrar"). Com sessão, o topo do painel é a faixa do menu único (sino · foto · ≡) em
  todas as larguras, e a Conta (Ajuda, Notificações, Como você usa a Viva) mora no ≡.
*/

const barra = (page: Page) => page.locator("nav[aria-label='Navegação principal']");

test.describe("T2389 — E1404 a barra de baixo; E1461 o topo de volta no celular", () => {
  test("visitante a 390: o topo com logo e ☰ (E1461), aba Entrar, nomes curtos; a busca depois do título", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const topo = page.getByTestId("topo-publico");
    await expect(topo).toBeVisible();
    await expect(topo.locator("a[data-logo]").first()).toBeVisible();
    await expect(topo.getByRole("button", { name: /menu/i }).first()).toBeVisible();
    // E1427 (menu único) não muda o visitante: pelo E1461 (Daniel 12/12, mais recente) a barra de baixo sem sessão fica
    // como estava — 6 abas, "Chat" e "Entrar".
    const entrar = barra(page).getByRole("link", { name: "Entrar" });
    await expect(entrar).toBeVisible();
    await expect(entrar).toHaveAttribute("href", "/auth");
    // Asserção alterada (E1427, menu único): a barra ganhou o desenho das capturas aprovadas (BarraMenuUnico, sem <li>);
    // as 6 abas contam-se pelos links e os rótulos pelo [data-rotulo]. O que se afirma é o mesmo: 6 abas, nada cortado.
    await expect(barra(page).getByRole("link")).toHaveCount(6);
    await expect(barra(page).getByText("Chat", { exact: true })).toBeVisible();
    // Nenhum rótulo cortado com 6 abas.
    const cortados = await barra(page).locator("[data-rotulo]").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
    expect(cortados).toEqual([]);
    // Nada sem casa: os destinos do antigo menu ☰ estão no rodapé (Planos só com a chave de preços).
    const rodape = page.locator("footer");
    for (const [nome, href] of [["Buscar imóveis", "/buscar"], ["Para proprietários", "/para-proprietarios"], ["Para empresas", "/empresas"], ["Ser avaliador", "/parceiros/avaliadores"], ["Fale com a Viva", "/ajuda/fale-com-a-viva"]] as const)
      await expect(rodape.getByRole("link", { name: nome, exact: true }), nome).toHaveAttribute("href", href);
    // E1461: a busca volta a vir depois do título no herói (como antes do E1404).
    const busca = await page.getByTestId("busca-principal").boundingBox();
    const h1 = await page.locator("h1").first().boundingBox();
    expect(busca!.y).toBeGreaterThan(h1!.y);
  });

  test("visitante a 390 na Busca: o topo fica e a faixa prende-se logo abaixo dele depois de rolar (E1461)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/buscar");
    const topo = page.getByTestId("topo-publico");
    await expect(topo).toBeVisible();
    const faixa = page.getByTestId("busca-topo-fixo");
    await expect(faixa).toBeVisible();
    await page.mouse.wheel(0, 900);
    // A faixa fica presa aos 72 px (top-18, a altura do topo público), sem espaço entre ela e o topo.
    await expect.poll(async () => Math.round((await faixa.boundingBox())!.y)).toBe(72);
    const t = (await topo.boundingBox())!;
    expect(Math.round(t.y)).toBe(0);
    expect(Math.round(t.y + t.height)).toBeGreaterThanOrEqual(72);
  });

  for (const largura of [768, 1280]) {
    test(`visitante a ${largura}: o topo fica, e a busca do Início vem depois do título`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto("/");
      await expect(page.getByTestId("topo-publico")).toBeVisible();
      const busca = await page.getByTestId("busca-principal").boundingBox();
      const h1 = await page.locator("h1").first().boundingBox();
      expect(busca!.y).toBeGreaterThan(h1!.y);
    });
  }

  test.describe("com sessão (laboratório)", () => {
    test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");
    // Asserção alterada (E1427, menu único, Daniel 11/12): antes, os nomes curtos ("Interesse", "Chat") com a 6.ª aba Conta.
    // Agora a barra tem os 5 botões de trabalho do papel, com os nomes inteiros.
    const CONTAS = [
      // Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026).
      // ASSERÇÃO ALTERADA (E1488, coordenador 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu)
      { nome: "DONO17", email: process.env.TESTES_VARREDURA_DONO17_EMAIL, senha: process.env.TESTES_VARREDURA_DONO17_SENHA, abas: ["Início", "Anúncios", "Interessados", "Contratos", "Mensagens"] },
      { nome: "INQUILINA", email: process.env.TESTES_VARREDURA_INQUILINA_EMAIL, senha: process.env.TESTES_VARREDURA_INQUILINA_SENHA, abas: ["Início", "Buscar", "Pedidos", "Mensagens", "Estadia"] },
    ];
    for (const c of CONTAS) {
      test(`${c.nome} a 390: a faixa no painel (E1427), sem aba Conta; a Conta (no ≡) tem Ajuda, Notificações e a troca de papel`, async ({ page }) => {
        test.skip(!c.email || !c.senha, "conta da massa ausente");
        await page.setViewportSize({ width: 390, height: 844 });
        await entrarNaPagina(page, c.email!, c.senha!);
        await page.goto("/dashboard");
        // Asserção alterada (E1427, menu único, Daniel 11/12): antes, o topo do painel (topo-celular: logo, sino e avatar,
        // reposto pelo E1461). Com sessão, fora do /admin, o topo é a faixa do menu único, com o sino; o topo da equipe some.
        await expect(faixa(page)).toBeVisible();
        await expect(sinoDaFaixa(page)).toBeVisible();
        await expect(faixa(page).getByTestId("mu-foto")).toBeVisible();
        await expect(page.getByTestId("topo-celular")).toHaveCount(0);
        await expect(barraDeBaixo(page).locator("[data-rotulo]")).toHaveText(c.abas);
        // Asserção alterada (E1427): antes, a aba Conta (/dashboard/conta, acesa na Conta) com o menu da Conta na tela.
        // Agora não há aba Conta; a Conta é um grupo do ≡ com os mesmos destinos (Ajuda é item próprio do ≡).
        await expect(barra(page).getByRole("link", { name: /Conta$/ })).toHaveCount(0);
        const conta = await abrirConta(page);
        await expect(conta.locator('[data-href="/dashboard/notificacoes"]')).toBeVisible();
        // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): antes, "Como
        // você usa a Viva" (/dashboard/conta/papeis) na Conta do ≡ e o item Ajuda (/dashboard/conta/ajuda). Agora a ajuda do
        // ≡ é "Fale com a Viva" e a troca de modo mora em Configurações — provada lá, logo a seguir.
        // Asserção alterada (E1427 produção, Gerente 12/12, mapa dos destinos): "Fale com a Viva" cai na tela 15
        // (/dashboard/fale-com-a-viva); Configurações é a tela 17, sem troca de papel; a troca de modo mora na "Visão geral"
        // de cada grupo de ferramentas — provadas aqui, e a tela 17 provada aberta.
        // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12): "Fale com a Viva" mora na Ajuda; as Visões gerais com ?modo= saíram —
        // no topo, o Início único (a troca de modo é o seletor do menu, E1487 variante A).
        await abrirGrupo(page, "ajuda");
        await expect(painelDoMenu(page).locator('[data-href="/dashboard/fale-com-a-viva"]')).toBeVisible();
        await expect(destinoDoMenu(page, INICIO.href)).toHaveText(/Início/);
        await expect(painelDoMenu(page).locator('[data-href*="modo="]')).toHaveCount(0);
        await page.keyboard.press("Escape");
        await abrirConfiguracoes(page);
        // No /dashboard do site, no computador, a mesma faixa (56 px) — o topo de abas saiu (E1427).
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto("/dashboard");
        await expect(faixa(page)).toBeVisible();
        await expect(page.locator("[data-testid='topo-dono'], [data-testid='topo-morador']")).toHaveCount(0);
      });
    }
  });
});
