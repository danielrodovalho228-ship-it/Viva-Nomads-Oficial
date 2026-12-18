import { test, expect, type Page } from "@playwright/test";

/*
  t2473 — E1427 (menu único) @E1427: o protótipo usado com o dedo e o teclado, a 390 e a 1280 (o mesmo painel nas duas).
  ≡ à direita abre o painel pela direita; X, Esc e o véu fecham; o foco vai ao X e volta ao ≡; a foto leva ao Perfil
  sem abrir o menu; os grupos abrem no lugar, um de cada vez (E1427 atualizado: a lista plana do mockup de 12/12); tocar numa folha fecha o menu e o nome da tela vai para a
  faixa; a barra de baixo segue a área da tela aberta (proprietário em "Favoritos" → barra do morador); o visitante não
  tem barra. Não pede login (a rota do laboratório é pública fora da produção).
*/
test.use({ storageState: { cookies: [], origins: [] } });
const rota = (p: string) => `/laboratorio/prototipos/menu-unico/${p}`;

async function abrirMenu(page: Page) {
  await page.getByTestId("mu-abrir-menu").click();
  await expect(page.getByTestId("mu-painel")).toBeVisible();
}

test.describe("t2473 — o menu único usado com o dedo e o teclado @E1427", () => {
  for (const largura of [390, 1280]) {
    test(`${largura} px — o ≡ à direita abre o mesmo painel pela direita; X, Esc e o véu fecham`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await page.goto(rota("proprietario"));
      const faixa = await page.getByTestId("mu-faixa").boundingBox();
      const ham = await page.getByTestId("mu-abrir-menu").boundingBox();
      expect(ham!.x + ham!.width, "≡ no canto direito").toBeGreaterThan(faixa!.width - 60);
      expect(ham!.height, "toque de 44 px").toBeGreaterThanOrEqual(44);
      await abrirMenu(page);
      const painel = await page.getByTestId("mu-painel").boundingBox();
      expect(Math.round(painel!.x + painel!.width), "o painel encosta à direita").toBe(largura);
      await expect(page.getByTestId("mu-fechar")).toBeFocused();
      await page.getByTestId("mu-fechar").click();
      await expect(page.getByTestId("mu-painel")).toBeHidden();
      await expect(page.getByTestId("mu-abrir-menu")).toBeFocused();
      await abrirMenu(page);
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("mu-painel")).toBeHidden();
      await abrirMenu(page);
      await page.getByTestId("mu-veu").click({ position: { x: 10, y: 400 } });
      await expect(page.getByTestId("mu-painel")).toBeHidden();
    });
  }

  // Asserção alterada (E1427 produção, Gerente 12/12, mapa do menu): o cartão do menu ("Ver perfil") leva ao perfil como
  // os outros o veem (tela 1, /dashboard/conta/perfil-publico); a foto da faixa continua no Perfil (antes os dois no Perfil).
  // ASSERÇÃO ALTERADA (E1487, um perfil só, 14/12): o cartão "Ver perfil" leva ao MESMO destino da foto, o Perfil
  // (antes, /dashboard/conta/perfil-publico).
  test("390 px — a foto leva ao Perfil e não abre o menu; o cartão do menu leva ao mesmo Perfil (E1487)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(rota("morador"));
    await page.getByTestId("mu-foto").click();
    await expect(page.getByTestId("mu-painel")).toBeHidden();
    // Asserção alterada (§45/§46 (b), 18/12): o nome saiu da faixa (logótipo oficial à esquerda em todas as telas, como no
    // mockup aprovado); o nome da tela é o do cabeçalho, para o leitor de ecrã. Mesma força: o nome exato.
    await expect(page.getByTestId("mu-titulo")).toHaveCount(0);
    await expect(page.getByTestId("mu-faixa")).toHaveAttribute("aria-label", "Perfil");
    await expect(page.getByTestId("mu-conteudo")).toHaveAttribute("data-tela", "/dashboard/conta/perfil");
    await abrirMenu(page);
    await page.getByTestId("mu-cartao-perfil").click();
    await expect(page.getByTestId("mu-conteudo")).toHaveAttribute("data-tela", "/dashboard/conta/perfil");
  });

  test("390 px — os grupos abrem no lugar, um de cada vez; a folha fecha o menu e dá o nome à faixa", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(rota("proprietario"));
    await abrirMenu(page);
    // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): os grupos são
    // agora Ferramentas do proprietário e Conta (antes Meus imóveis e Conta). A Conta do mockup tem quatro folhas na
    // ordem dele. Asserção alterada (E1427 produção, Gerente 12/12: o Daniel aprovou os mockups): os nomes são os do mockup
    // e os destinos as rotas do mapa (antes os nomes das páginas da Conta: Pagamentos, Segurança e verificações, Dados).
    // Asserção alterada (Gerente, respostas de 12/12 às dúvidas 7–11): as quatro folhas na ordem do mockup, cada uma com o
    // nome da página que abre (Pagamentos, Notificações, Segurança e verificações, Dados); os destinos seguem os do mapa.
    // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12): os grupos da v3.1 (Meus imóveis em vez de Ferramentas do proprietário);
    // as Configurações (tela 17) fecham a Conta.
    await page.getByTestId("mu-grupo-imoveis").click();
    await expect(page.getByTestId("mu-grupo-imoveis")).toHaveAttribute("aria-expanded", "true");
    await page.getByTestId("mu-grupo-conta").click();
    await expect(page.getByTestId("mu-grupo-imoveis")).toHaveAttribute("aria-expanded", "false");
    const conta = page.getByTestId("mu-filhos-conta");
    await expect(conta.getByTestId("mu-folha")).toHaveText(["Taxas e pagamentos", /^Notificações\d*$/, "Documentos", "Dados fiscais", "Configurações"]); // o selo dos avisos não lidos cola ao nome; asserção alterada (menu, telas 10, 12 e 13)
    await expect(conta.locator('[data-href="/dashboard/notificacoes"]')).toHaveCount(1);
    await conta.locator('[data-href="/dashboard/conta/documentos-e-verificacao"]').click();
    await expect(page.getByTestId("mu-painel")).toBeHidden();
    await expect(page.getByTestId("mu-faixa")).toHaveAttribute("aria-label", "Documentos"); // asserção alterada (menu, tela 12; §34: "Documentos"; §45 (b): o nome no cabeçalho, não escrito na faixa)
  });

  test("390 px — a barra segue a área da tela aberta: o proprietário em Favoritos vê a barra do morador, sem aba Conta", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(rota("proprietario"));
    const abas = page.getByTestId("mu-barra").getByTestId("mu-aba");
    // Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026).
    // ASSERÇÃO ALTERADA (E1488, coordenador 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu)
    await expect(abas).toHaveText(["Início", "Anúncios", "Interessados", "Contratos", "Mensagens"].map((t) => new RegExp(`^${t}`)));
    await abrirMenu(page);
    // Asserção alterada (E1427 atualizado, Gerente 12/12): "Imóveis favoritos" é um item da lista plana (antes, uma folha
    // do grupo Minha moradia). O que se prova é o mesmo: a barra segue a área da tela aberta.
    // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12): "Imóveis favoritos" volta a ser folha de Minha moradia.
    await page.getByTestId("mu-grupo-moradia").click();
    await page.getByTestId("mu-painel").locator('[data-testid="mu-folha"][data-href="/dashboard/favoritos"]').click();
    await expect(page.getByTestId("mu-casca")).toHaveAttribute("data-papel-barra", "morador");
    await expect(abas).toHaveText(["Início", "Buscar", "Pedidos", "Mensagens", "Estadia"].map((t) => new RegExp(`^${t}`)));
    await expect(page.getByTestId("mu-barra").getByText("Conta")).toHaveCount(0);
  });

  // ASSERÇÃO ALTERADA (E1487, v3.1 do coordenador, 14/12): a lista da v3.1 — Início, os grupos dos papéis (nomes da lista
  // única), Conta e Ajuda, Sair por fim. Antes, a lista plana de 12/12 com 4 marcas de saída nos itens soltos; agora as
  // marcas moram nas folhas dos grupos e nenhuma linha da lista a tem.
  test("390 px — a lista v3.1: cartão do perfil, os itens na ordem, Sair por fim e a versão no fim", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(rota("proprietario"));
    await abrirMenu(page);
    const painel = page.getByTestId("mu-painel");
    await expect(painel.getByTestId("mu-cartao-perfil")).toContainText("Paulo Mendes");
    await expect(painel.getByTestId("mu-cartao-perfil")).toContainText("Ver perfil");
    const linhas = painel.getByTestId("mu-lista").locator(":scope > li > :first-child");
    await expect(linhas).toHaveText(
      ["Início", "Minha moradia", "Meus imóveis", "Contratos e dinheiro", "Mensagens e Ferramentas", "Conta", "Ajuda", "Sair"].map((t) => new RegExp(`^${t}`)),
    );
    await expect(painel.getByTestId("mu-lista").locator(":scope > li > :first-child").filter({ has: page.getByTestId("mu-saida") })).toHaveCount(0);
    await expect(painel.getByTestId("mu-versao")).toHaveText(/^\d+\.\d+\.\d+$/);
    // A versão fica centrada, depois do Sair.
    const sair = await painel.getByTestId("mu-sair").boundingBox();
    const versao = await painel.getByTestId("mu-versao").boundingBox();
    expect(versao!.y).toBeGreaterThan(sair!.y);
    expect(await painel.getByTestId("mu-versao").evaluate((e) => getComputedStyle(e).textAlign)).toBe("center");
    // Como na captura 4 do mockup: com a Conta aberta e a lista rolada até ao fim, o cartão fica preso em cima e a versão
    // em baixo; só a lista rola.
    const cartaoAntes = (await painel.getByTestId("mu-cartao-perfil").boundingBox())!.y;
    await painel.getByTestId("mu-grupo-conta").click();
    await painel.getByTestId("mu-rolagem").evaluate((e) => (e.scrollTop = e.scrollHeight));
    expect((await painel.getByTestId("mu-cartao-perfil").boundingBox())!.y).toBe(cartaoAntes);
    await expect(painel.getByTestId("mu-sair")).toBeInViewport();
    await expect(painel.getByTestId("mu-versao")).toBeInViewport();
  });

  test("390 px — o visitante: logotipo · Entrar · ≡, sem barra; o menu termina em \"Entrar ou criar conta\"", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(rota("visitante"));
    await expect(page.getByTestId("mu-barra")).toHaveCount(0);
    await expect(page.getByTestId("mu-entrar")).toBeVisible();
    await abrirMenu(page);
    await expect(page.getByTestId("mu-lista-visitante").getByTestId("mu-item")).toHaveCount(6);
    await expect(page.getByTestId("mu-entrar-menu")).toHaveText("Entrar ou criar conta");
  });
});
