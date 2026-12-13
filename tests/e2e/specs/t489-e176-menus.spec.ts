import { abrirMenuUnico, gruposDoMenu, painelMenu } from "../fixtures/menu-unico";
import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, criarLead, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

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
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t489.${sufixo}@lab.vivanomads.test`, nome: "Dora Menus", role: "owner" as const };
const morador = { email: `morador.t489.${sufixo}@lab.vivanomads.test`, nome: "Mara Menus", role: "tenant" as const };
const ids: Record<string, string> = {};
const MORADOR_BAIXO = ["Início", "Buscar", "Pedidos", "Chat", "Estadia", "Conta"]; // E1404: 6 abas, nomes curtos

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
      if (largura === 1280) {
        // ASSERÇÃO ALTERADA (E1427, menu único): as abas e o "Conta ▾" do topo saíram; o ≡ tem os grupos, a Conta, a Ajuda e Sair.
        await abrirMenuUnico(p, p.getByTestId("topo-morador"));
        expect(await gruposDoMenu(p)).toEqual(["Início", "Minha moradia", "Mensagens", "Anunciar meu imóvel"]);
        await expect(painelMenu(p).getByTestId("menu-unico-pessoal").getByRole("link")).toHaveText([/Ajuda/]);
        await expect(painelMenu(p).getByRole("button", { name: /Sair/ })).toBeVisible();
      } else {
        // Asserção alterada (E1404, 11/12): no celular o topo saiu; a barra de baixo tem a 6ª aba (Conta, com nome curto
        // "Chat" ao lado) e a tela Conta absorveu o menu do avatar — para o morador puro, os Atalhos são só "Ajuda".
        await expect.poll(async () => (await barra(p).locator("a").allInnerTexts().catch(() => [] as string[])).map((t) => t.replace(/\d+\+?/g, "").trim()), { timeout: 30_000 }).toEqual(MORADOR_BAIXO);
        await barra(p).getByRole("link", { name: /Conta$/ }).click();
        await expect(p.getByTestId("conta-menu").locator('[data-grupo="atalhos"] a')).toHaveText([/^Ajuda/], { timeout: 30_000 });
        await expect(p.getByTestId("conta-menu").getByRole("button", { name: /Sair/ })).toBeVisible();
      }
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
    await expect(p.getByTestId("subabas-dono").locator("a")).toHaveText(["Contratos", "Ganhos", "Caução", "Recibos e notas"], { timeout: 30_000 });
    await p.getByTestId("subaba-dono-ganhos").click();
    await expect(p).toHaveURL(/\/dashboard\/ganhos$/);
    await expect(p.getByTestId("ganhos")).toBeVisible({ timeout: 30_000 });
    await expect(p.getByRole("heading", { level: 1, name: "Ganhos" })).toBeVisible();
    await p.screenshot({ path: `${SAIDA}/t489-ganhos-1280.png` });
    // ASSERÇÃO ALTERADA (E1427, menu único): o "Conta ▾" saiu; o ≡ do dono tem os dois lados da conta, sem "Modo morador".
    await abrirMenuUnico(p, p.getByTestId("topo-dono"));
    expect((await gruposDoMenu(p)).slice(0, 4)).toEqual(["Início", "Meus imóveis", "Contratos e dinheiro", "Mensagens"]);
    await expect(painelMenu(p).getByText(/Modo morador/)).toHaveCount(0);
    await p.screenshot({ path: `${SAIDA}/t489-avatar-dono-1280.png` });
    await p.keyboard.press("Escape");
    await p.goto(`/dashboard/fechamento?c=${ids.lead}`, { waitUntil: "domcontentloaded" });
    await expect(p.getByTestId("voltar-lista")).toHaveText(/Interessados/, { timeout: 30_000 });
    await expect(p.getByTestId("voltar-lista")).toHaveAttribute("href", "/dashboard/leads");
    await expect(p.getByRole("button", { name: /^Voltar$/ })).toHaveCount(0);
    await p.screenshot({ path: `${SAIDA}/t489-fechamento-1280.png` });
    await p.context().close();
  });

  // Asserção alterada (E1404, 11/12): no celular o topo saiu (o do painel e o público). A troca de modo mora nos Atalhos da
  // tela Conta e a volta ao painel a partir da /buscar é o "Início" da barra de baixo (o antigo "Meu painel" do ☰).
  test("390 px — papel persiste: o dono em modo morador vai à /buscar e volta pelo Início da barra de baixo ainda morador", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto("/dashboard", { waitUntil: "domcontentloaded" });
    const rotulos = async () => (await barra(p).locator("a").allInnerTexts().catch(() => [] as string[])).map((t) => t.replace(/\d+\+?/g, "").trim());
    await barra(p).getByRole("link", { name: /Conta$/ }).click({ timeout: 30_000 });
    await p.getByTestId("conta-menu").getByRole("button", { name: /Modo morador/ }).click();
    await expect.poll(rotulos, { timeout: 30_000 }).toEqual(MORADOR_BAIXO);
    await p.goto("/buscar", { waitUntil: "networkidle" });
    // ASSERÇÃO ALTERADA (E1427): com sessão, a /buscar também tem o cabeçalho com o sino, a foto e o ≡ (também no celular).
    await expect(p.getByTestId("topo-publico").getByTestId("faixa-sessao")).toBeVisible({ timeout: 30_000 });
    await expect.poll(rotulos, { timeout: 30_000 }).toEqual(MORADOR_BAIXO);
    await barra(p).getByRole("link", { name: "Início" }).click();
    await expect(p).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
    await expect.poll(rotulos, { timeout: 30_000 }).toEqual(MORADOR_BAIXO);
    await p.screenshot({ path: `${SAIDA}/t489-papel-persiste-390.png` });
    await p.context().close();
  });

  // Asserção alterada (E1404, 11/12): sem topo público no celular (< 768 px), o ☰ vive do tablet para cima; a 390 os
  // mesmos destinos moram no rodapé e o Entrar na barra de baixo (T2389). Antes: 390 px.
  for (const largura of [1280, 768] as const) {
    test(`${largura} px — topo público: Imóveis · Anunciar · Empresas + Fale com a Viva + Entrar; /buscar mantém o cabeçalho; /auth com saída`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: largura === 768 ? 1024 : 900 });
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
