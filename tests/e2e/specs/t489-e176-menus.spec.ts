import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, criarLead, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { abrirConfiguracoes, abrirConta, abrirGrupo, abrirMenu, barraDoPapel, destinoDoMenu, faixa, painelDoMenu, trocarPapelPeloMenu, INICIO, esperarInicioDoPapel } from "../fixtures/menu-unico";

// E563: "Planos" só aparece com a página de preços religada (NEXT_PUBLIC_PRECOS_VISIVEL=1).
// Asserção alterada (E1368, decisão do Daniel 09/12; Gerente 09/12): "Parceiros" sai do menu público; entra "Para avaliadores".
const NAV_PUBLICO = process.env.NEXT_PUBLIC_PRECOS_VISIVEL === "1" ? ["Imóveis", "Para proprietários", "Empresas", "Para avaliadores", "Planos"] : ["Imóveis", "Para proprietários", "Empresas", "Para avaliadores"];

/*
  T489 — E176-IMPL (especificação aprovada em docs/e176-menus-spec.md; mockups aprovados pelo Daniel em 25/10):
   1. D2 — avatar = atalho curto: Minha conta · Modo <outro papel> · Ajuda · Sair ("Sair" uma vez só).
   2. D1 — morador sem estadia vê as 5 abas (Estadia sempre); a Estadia mostra "Minhas estadias" vazia com Buscar.
   3. D1 — Contratos do dono ganha a subaba Ganhos (/dashboard/ganhos).
   4. Papel persiste — dono em modo morador vai à /buscar e volta pelo "Meu painel": continua morador.
   5. Visitas do morador: nada de "Pedidos nos meus imóveis".
   6. Voltar — Fechamento com "← Interessados" no topo e sem o "Voltar" do fim do formulário.
   7. Topo público — Imóveis · Anunciar · Empresas + Fale com a Viva + Entrar; o cabeçalho fica na /buscar; /auth com
      "Voltar ao site".
  Reconferência do E176 (parte logada) pedida pela vigia (31/10): rodada no lab-crítico sobre a main atual.
  Asserção alterada (E1427, menu único, Daniel 11/12): o avatar curto (1) e a aba Conta do E1404 saíram. Com sessão, em todas
  as larguras, a faixa (sino · foto · ≡) e o ≡ com tudo: os grupos de trabalho, Conta, Ajuda e Sair (uma vez só). A troca de
  modo é a da Conta (≡ → Conta → "Como você usa a Viva"). A barra de baixo tem só os 5 botões de trabalho, nomes inteiros.
  Com sessão, a /buscar também mostra a faixa (não o topo público).
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t489.${sufixo}@lab.vivanomads.test`, nome: "Dora Menus", role: "owner" as const };
const morador = { email: `morador.t489.${sufixo}@lab.vivanomads.test`, nome: "Mara Menus", role: "tenant" as const };
const ids: Record<string, string> = {};
const MORADOR_5 = ["Início", "Buscar", "Pedidos", "Mensagens", "Estadia"];
// E1495: as abas da conta com imóvel (abas-painel.ts, ABAS_PROPRIETARIO), as mesmas em qualquer modo e página.
const DONO_BAIXO = ["Início", "Anúncios", "Interessados", "Contratos", "Mensagens"];

// A troca de modo salva e recarrega o painel (E190): a leitura da barra no meio da recarga volta vazia e o poll tenta de novo.
const barra = (p: Page) => p.getByRole("navigation", { name: "Navegação principal" });

test.describe("T489 — E176-IMPL: menus conforme a especificação aprovada", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.morador = await criarConta(morador, senha);
    await adm().from("profiles").update({ is_teste: true }).in("id", [ids.dono, ids.morador]);
    ids.imovel = await criarImovelPronto(ids.dono, `Studio menus t489 ${sufixo}`, { ativo: true });
    // O fechamento só existe a partir de uma candidatura aceita (sem ela, a tela é a guarda "Ver interessados").
    ids.lead = await criarLead(ids.dono, ids.morador, ids.imovel, true);
  });
  test.afterAll(async () => {
    await adm().from("leads").delete().eq("owner_id", ids.dono ?? "");
    await apagarContas([ids.dono, ids.morador]);
  });

  for (const largura of [1280, 390] as const) {
    test(`${largura} px — avatar curto; morador sem estadia com as 5 abas e a lista de estadias vazia`, async ({ browser }) => {
      const p = await entrar(browser, morador.email, senha);
      await p.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
      // Asserção alterada (E1427, menu único, Daniel 11/12): antes, a 1280 o topo de abas e o avatar curto (Minha conta ·
      // Ajuda · Sair), a 390 a aba Conta. Agora, nas duas larguras, a faixa e o ≡: para o morador puro, a parte da pessoa é
      // Conta e Ajuda, e "Sair" fecha a lista; a barra (no DOM em todas as larguras) tem as 5 abas do morador.
      await expect(faixa(p)).toBeVisible({ timeout: 30_000 });
      await expect.poll(async () => (await barraDoPapel(p).locator("[data-rotulo]").allInnerTexts().catch(() => [] as string[])).map((t) => t.trim()), { timeout: 30_000 }).toEqual(MORADOR_5);
      const painel = await abrirMenu(p);
      // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): antes, a lista pessoal
      // [Conta, Ajuda] e a lista "Sair" à parte. Agora, na lista única: o grupo Conta, "Fale com a Viva" (o antigo Ajuda),
      // Configurações, e "Sair" como o último item da mesma lista.
      const lista = painel.getByTestId("mu-lista");
      await expect(lista.getByTestId("mu-grupo-conta")).toHaveText(/Conta/);
      // Asserção alterada (E1427 produção, Gerente 12/12, mapa dos destinos): "Fale com a Viva" cai na tela 15.
      // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12: "depois Conta e Ajuda; Sair por fim"): Configurações fecha o grupo Conta
      // e "Fale com a Viva" mora no grupo Ajuda (antes, itens soltos da lista).
      await lista.getByTestId("mu-grupo-conta").click();
      await expect(lista.locator('[data-testid="mu-folha"][data-href="/dashboard/configuracoes"]')).toHaveText(/Configurações/);
      await lista.getByTestId("mu-grupo-ajuda").click();
      await expect(lista.locator('[data-testid="mu-folha"][data-href="/dashboard/fale-com-a-viva"]')).toHaveText(/Fale com a Viva/);
      await expect(lista.locator(":scope > li").last().getByTestId("mu-sair")).toHaveText(/Sair/);
      await expect(p.getByText("Sair", { exact: true })).toHaveCount(1);
      await p.screenshot({ path: `${SAIDA}/t489-avatar-morador-${largura}.png` });
      await p.keyboard.press("Escape");
      await p.goto("/dashboard/locacoes", { waitUntil: "domcontentloaded" });
      // Asserção alterada (E1421, ordem 2397): o título é o nome da aba ("Minha estadia").
      await expect(p.getByRole("heading", { level: 1, name: "Minha estadia", exact: true })).toBeVisible({ timeout: 30_000 });
      await expect(p.getByText("Você ainda não tem estadias")).toBeVisible();
      await expect(p.getByRole("link", { name: "Buscar imóveis" })).toHaveAttribute("href", "/buscar");
      await p.screenshot({ path: `${SAIDA}/t489-estadia-vazia-${largura}.png` });
      // Visitas do morador: só as dele.
      await p.goto("/dashboard/visitas", { waitUntil: "domcontentloaded" });
      await expect(p.getByRole("heading", { level: 1, name: "Visitas" })).toBeVisible({ timeout: 30_000 });
      await expect(p.getByText("Pedidos nos meus imóveis")).toHaveCount(0);
      await p.context().close();
    });
  }

  test("1280 px — dono: avatar curto com Modo morador; Contratos com a subaba Ganhos; Fechamento com o voltar no topo", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.goto("/dashboard/contratos", { waitUntil: "domcontentloaded" });
    // ASSERÇÃO ALTERADA (Pista 4, ronda 7: a tela 7 do mockup chama-se "Recibos e documentos"; a subaba diz o nome da tela, E1421).
    await expect(p.getByTestId("subabas-dono").locator("a")).toHaveText(["Contratos", "Ganhos", "Caução", "Recibos e documentos"], { timeout: 30_000 });
    await p.getByTestId("subaba-dono-ganhos").click();
    await expect(p).toHaveURL(/\/dashboard\/ganhos$/);
    await expect(p.getByTestId("ganhos")).toBeVisible({ timeout: 30_000 });
    await expect(p.getByRole("heading", { level: 1, name: "Ganhos" })).toBeVisible();
    await p.screenshot({ path: `${SAIDA}/t489-ganhos-1280.png` });
    // Asserção alterada (E1427, menu único, Daniel 11/12): antes, o avatar curto do dono (Minha conta · Modo morador ·
    // Ajuda · Sair). Agora o ≡: Conta (com "Como você usa a Viva", onde se troca o modo), Ajuda e Sair no fim.
    // Asserção alterada (E1427 atualizado, Gerente 12/12, mockups sobre os prints do Furnished Finder): antes, Conta → "Como
    // você usa a Viva" no menu, Ajuda (/dashboard/conta/ajuda) e a lista "Sair". Agora o grupo Conta só tem pagamentos,
    // avisos, segurança e dados; "Fale com a Viva" é o item de ajuda e "Sair" fecha a lista única; a troca de modo mora em
    // Configurações (≡ → Configurações → "Como você usa a Viva"), provada logo abaixo, depois da foto do menu.
    // Asserção alterada (E1427 produção, Gerente 12/12, mapa dos destinos): "Fale com a Viva" cai na tela 15;
    // Configurações é a tela 17 (sem troca de papel) e a troca de modo mora na "Visão geral" de cada grupo — provadas aqui.
    await abrirConta(p);
    // ASSERÇÃO ALTERADA (E1487, v3.1 de 14/12): "Fale com a Viva" mora na Ajuda (grupo depois da Conta).
    await abrirGrupo(p, "ajuda");
    await expect(painelDoMenu(p).locator('[data-href="/dashboard/fale-com-a-viva"]')).toBeVisible();
    await expect(painelDoMenu(p).getByTestId("mu-lista").locator(":scope > li").last().getByTestId("mu-sair")).toHaveText(/Sair/);
    await p.screenshot({ path: `${SAIDA}/t489-avatar-dono-1280.png` });
    // ASSERÇÃO ALTERADA (E1487): sem Visões gerais com ?modo=; no topo, o Início único.
    await expect(destinoDoMenu(p, INICIO.href)).toHaveText(/Início/);
    await expect(painelDoMenu(p).locator('[data-href*="modo="]')).toHaveCount(0);
    await p.keyboard.press("Escape");
    await abrirConfiguracoes(p);
    await p.goto(`/dashboard/fechamento?c=${ids.lead}`, { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("voltar-lista")).toHaveText(/Interessados/, { timeout: 30_000 });
    await expect(p.getByTestId("voltar-lista")).toHaveAttribute("href", "/dashboard/leads");
    await expect(p.getByRole("button", { name: /^Voltar$/ })).toHaveCount(0);
    await p.screenshot({ path: `${SAIDA}/t489-fechamento-1280.png` });
    await p.context().close();
  });

  // Asserção alterada (E1404, 11/12): no celular o topo saiu (o do painel e o público). A troca de modo mora nos Atalhos da
  // tela Conta e a volta ao painel a partir da /buscar é o "Início" da barra de baixo (o antigo "Meu painel" do ☰).
  // Asserção alterada (E1427, menu único, Daniel 11/12): a troca de modo é pelo ≡ (Conta → "Como você usa a Viva"); com
  // sessão a /buscar mostra a faixa do menu único, não o topo público.
  // ASSERÇÃO ALTERADA (E1495, Gerente 14/12 — menu único SEM troca de modo): as abas de trabalho são as da CONTA (a Dora
  // tem imóvel: as do proprietário) e não mudam com o modo nem com a página; o modo morador persiste no Início. Antes: a
  // barra trocava para as 5 do morador (MORADOR_5) e ficava assim na /buscar e de volta ao Início.
  test("390 px — papel persiste: o dono em modo morador vai à /buscar e volta pelo Início da barra de baixo ainda morador", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    const rotulos = async () => (await barra(p).locator("[data-rotulo]").allInnerTexts().catch(() => [] as string[])).map((t) => t.trim());
    await trocarPapelPeloMenu(p, "morador");
    await esperarInicioDoPapel(p, "morador");
    await expect.poll(rotulos, { timeout: 30_000 }).toEqual(DONO_BAIXO);
    await p.goto("/buscar", { waitUntil: "networkidle" });
    // Asserção alterada (E1427, menu único, Daniel 11/12): antes (E1461) o topo público; com sessão a /buscar tem a faixa.
    await expect(faixa(p)).toBeVisible({ timeout: 30_000 });
    await expect(p.getByTestId("topo-publico")).toHaveCount(0);
    await expect.poll(rotulos, { timeout: 30_000 }).toEqual(DONO_BAIXO);
    await barra(p).getByRole("link", { name: "Início" }).click();
    await esperarInicioDoPapel(p, "morador");
    await expect.poll(rotulos, { timeout: 30_000 }).toEqual(DONO_BAIXO);
    await p.screenshot({ path: `${SAIDA}/t489-papel-persiste-390.png` });
    await p.context().close();
  });

  // Asserção restaurada (E1461, Daniel 12/12): o topo público voltou ao celular; o ☰ confere-se outra vez a 390 (no E1404,
  // a 768).
  for (const largura of [1280, 390] as const) {
    test(`${largura} px — topo público: Imóveis · Anunciar · Empresas + Fale com a Viva + Entrar; /buscar mantém o cabeçalho; /auth com saída`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await page.goto("/buscar", { waitUntil: "domcontentloaded" });
      const topo = page.getByTestId("topo-publico");
      await expect(topo).toBeVisible({ timeout: 30_000 });
      if (largura === 1280) {
        await expect(topo.getByTestId("nav-links").getByRole("link")).toHaveText(NAV_PUBLICO);
        await expect(topo.getByTestId("nav-fale-com-a-viva")).toBeVisible();
        await expect(topo.getByTestId("nav-entrar")).toHaveText("Entrar");
      } else {
        await topo.getByTestId("nav-menu").click();
        await expect(page.getByTestId("nav-menu-lista").getByRole("link")).toHaveText([...NAV_PUBLICO, "Fale com a Viva", "Entrar"]);
      }
      await page.screenshot({ path: `${SAIDA}/t489-topo-buscar-${largura}.png` });
      await page.goto("/auth", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("auth-voltar-site")).toHaveAttribute("href", "/", { timeout: 30_000 });
      await page.screenshot({ path: `${SAIDA}/t489-auth-${largura}.png` });
    });
  }
});
