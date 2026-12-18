import { test, expect, type Page } from "@playwright/test";
import { conversationId } from "../../../src/lib/messages/conversation-id";
import {
  NO_LABORATORIO,
  TELEFONE_LAB,
  adm,
  apagarContas,
  cpfAleatorio,
  criarConta,
  criarImovelPronto,
  entrar,
  gravarMensagem,
  novaSenha,
  novoSufixo,
} from "../fixtures/laboratorio";
import { noPasso, naParteComodidades } from "../fixtures/cadastro";
import { abrirGrupo, abrirMenu, cobrarCascaSemLateral } from "../fixtures/menu-unico";

// E176 (parte 2): "Notificações" é a página única do sino (/dashboard/notificacoes), não /dashboard/conta/notificacoes.
const hrefConta = (s: string) => (s === "notificacoes" ? "/dashboard/notificacoes" : `/dashboard/conta/${s}`);

/*
  T280 — Prompt 43 (perfil, calendários, fluxos, conta única, onboarding e Anunciar em 6 passos), a 390 e 1280 px:
  1. Conta com os 3 papéis: "Seus papéis" com os 3 ativos, Conta em 4 grupos, nenhum seletor de modo; a barra do
     celular segue o contexto da tela (parceiro, proprietário, morador) sem segundo login.
  2. Conta só morador: convites "Anunciar um imóvel" e "Quero ser parceiro"; checklist de morador no Início; nada de
     proprietário ou parceiro além dos convites.
  3. Checklist some ao ativar: o dono com anúncio no ar não vê o checklist de proprietário.
  4. Mensagens: a conversa abre com o contexto no topo (tipo e imóvel).
  5. Anunciar (hoje o assistente em 10 passos; era o de 6): um rascunho das 5 etapas reabre sem perder campo (antes =
     depois no banco) e, sem a declaração das câmeras, não publica.
  6. "Falar com a Viva" nas telas de decisão; perfil público sem CPF, telefone nem e-mail.
  7. Calendários: disponibilidade do imóvel e agenda do parceiro com o MESMO componente.
*/
const SAIDA = "tests/laboratorio/saida";

async function abas(page: Page): Promise<string[]> {
  const barra = page.locator('nav[aria-label="Navegação principal"]');
  await expect(barra).toBeVisible();
  return barra.getByRole("link").evaluateAll((els) => els.map((e) => (e.textContent ?? "").trim()));
}

async function semRolagemLateral(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
}

test.describe("T280 — conta única e fluxos do Prompt 43", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });
  test.setTimeout(180_000);

  const senha = novaSenha();
  const sufixo = novoSufixo();
  const tres = { email: `tres.t278.${sufixo}@lab.vivanomads.test`, nome: "Tereza Tres Papeis", role: "owner" as const };
  const morador = { email: `morador.t278.${sufixo}@lab.vivanomads.test`, nome: "Mauro Morador Prado", role: "tenant" as const };
  const ids: Record<string, string | undefined> = {};
  const TITULO = `Studio T280 ${sufixo}`;
  /** Rascunho da ordem ANTIGA (5 etapas, parado em "O que encontramos"); cada largura começa dele. */
  const RASCUNHO_5_ETAPAS = {
    ordemEtapas: 3, step: 2, etapaMax: 3, street: "Rua do Laboratório", numero: "72", neighborhood: "Centro", city: "Uberlândia",
    bedrooms: "2", bathrooms: "1", maxGuests: "3", areaM2: "41", title: "Rascunho T280 seis passos",
    description: "Rascunho do laboratório para conferir os 6 passos do Anunciar.", monthlyPrice: "3100",
    garantias: { caucao_avista: true }, amenityKeys: { ar_condicionado: true },
  };

  test.beforeAll(async () => {
    ids.tres = await criarConta(tres, senha);
    ids.morador = await criarConta(morador, senha);
    // Asserção alterada (E1486 peça 5, 14/12): sem nada, o morador vê o Início vazio do mockup 4A/4B, sem o guia; o morador
    // desta conferência guarda uma busca (o 1º passo), para o guia "Para encontrar seu imóvel" aparecer. Antes: conta nova.
    { const { error } = await adm().from("buscas_salvas").insert({ usuario_id: ids.morador, parametros: "local=Uberl%C3%A2ndia", resumo: "Uberlândia" }); if (error) throw error; }
    ids.imovel = await criarImovelPronto(ids.tres, TITULO, { ativo: true });
    const { error } = await adm()
      .from("parceiros")
      .insert({ user_id: ids.tres, tipo_pessoa: "pf", documento: cpfAleatorio(), nome_publico: "Tereza Servicos", slug: `tereza-t280-${sufixo}`.toLowerCase() });
    if (error) throw error;
    await gravarMensagem(ids.morador, ids.tres, ids.imovel, "Olá! O studio está livre em dezembro?", conversationId(ids.morador, ids.tres, ids.imovel));
    // Rascunho da ordem ANTIGA (5 etapas, parado em "O que encontramos"), sem a declaração das câmeras.
    const { data, error: e2 } = await adm()
      .from("properties")
      .insert({
        owner_id: ids.tres, title: "Rascunho T280 seis passos", description: "Rascunho do laboratório para conferir os 6 passos do Anunciar.",
        property_type: "Apartamento", address: "Centro", city: "Uberlândia", state: "MG", bedrooms: 2, bathrooms: 1, area_m2: 41,
        min_period_days: 30, max_period_days: 180, monthly_price: 3100, status: "draft",
        draft_data: RASCUNHO_5_ETAPAS,
      })
      .select("id")
      .single();
    if (e2) throw e2;
    ids.rascunho = data.id as string;
  });

  test.afterAll(async () => {
    if (ids.imovel) await adm().from("messages").delete().eq("property_id", ids.imovel);
    if (ids.tres) await adm().from("parceiros").delete().eq("user_id", ids.tres);
    await apagarContas([ids.tres, ids.morador]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura}px — conta com 3 papéis: Seus papéis, 4 grupos, sem seletor de modo`, async ({ browser }) => {
      const page = await entrar(browser, tres.email, senha);
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await page.goto("/dashboard/conta/papeis", { waitUntil: "domcontentloaded" });
      const papeis = page.getByTestId("seus-papeis").locator("visible=true").first();
      await expect(papeis).toBeVisible({ timeout: 25_000 });
      for (const p of ["morador", "proprietario", "parceiro"]) await expect(papeis.locator(`[data-papel="${p}"]`)).toHaveAttribute("data-ativo", "1");
      await expect(page.getByRole("radiogroup", { name: /modo/i })).toHaveCount(0);
      await expect(page.getByText(/Proprietário \| Inquilino/)).toHaveCount(0);
      if (largura === 390) {
        // A1: no celular /dashboard/conta é o menu; o grupo "Conta" leva às oito telas (Notificações, Privacidade, Pagamentos…).
        await page.goto("/dashboard/conta", { waitUntil: "domcontentloaded" });
        const grupoConta = page.locator('[data-testid="conta-grupo"][data-grupo="Conta"]');
        await expect(grupoConta).toBeVisible({ timeout: 25_000 });
        for (const s of ["notificacoes", "privacidade", "pagamentos"]) await expect(grupoConta.locator(`a[href="${hrefConta(s)}"]`)).toHaveCount(1);
        // A barra segue o contexto da tela, sem troca manual nem segundo login.
        await page.goto("/dashboard/parceiro", { waitUntil: "domcontentloaded" });
        await expect(async () => expect(await abas(page)).toContain("Agenda")).toPass({ timeout: 25_000 });
        await page.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
        // Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026).
        await expect(async () => expect(await abas(page)).toContain("Anúncios") /* ASSERÇÃO ALTERADA (E1488, coordenador 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu) */).toPass({ timeout: 25_000 });
        // MENUS-5: sem contrato a aba "Estadia" não aparece. Asserção alterada (E1495, Gerente 14/12: as abas são as da
        // conta, não as da tela; uma conta com imóvel tem as do dono em toda a parte): antes, a tela do morador trazia as
        // abas do morador ("Pedidos"). Agora, na tela do morador, as mesmas cinco abas do dono, e "Pedidos" não.
        await page.goto("/dashboard/candidaturas", { waitUntil: "domcontentloaded" });
        await expect(async () => expect(await abas(page)).toEqual(["Início", "Anúncios", "Interessados", "Contratos", "Mensagens"])).toPass({ timeout: 25_000 });
        expect(await abas(page)).not.toContain("Pedidos");
        await expect(page).toHaveURL(/\/dashboard\/candidaturas/);
      } else {
        // A1: no computador a Conta é uma casca; Pagamentos tem a sua tela. Asserção alterada (cura da casca da Conta,
        // SEQ-1): antes, o menu lateral com um link a cada uma de seis secções. O menu lateral saiu: a navegação da Conta
        // vive no grupo Conta do menu único (taxas, notificações, documentos, dados fiscais, configurações), um link a cada.
        await page.goto("/dashboard/conta", { waitUntil: "domcontentloaded" });
        await cobrarCascaSemLateral(page, "perfil");
        await abrirMenu(page);
        const conta = await abrirGrupo(page, "conta");
        for (const h of ["/dashboard/conta/taxas-e-pagamentos", hrefConta("notificacoes"), "/dashboard/conta/documentos-e-verificacao", "/dashboard/conta/dados-fiscais", "/dashboard/configuracoes"]) await expect(conta.locator(`a[href="${h}"]`)).toHaveCount(1);
        await page.keyboard.press("Escape");
        await page.goto("/dashboard/conta/pagamentos", { waitUntil: "domcontentloaded" });
        await expect(page.getByTestId("conta-pagamentos")).toContainText("A Viva não recebe esse valor", { timeout: 25_000 });
      }
      // Início: as decisões e os blocos por papel, sem o checklist de proprietário (já tem anúncio no ar).
      await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 25_000 });
      await expect(page.locator('[data-testid="checklist-ativacao"][data-papel="proprietario"]')).toHaveCount(0);
      await semRolagemLateral(page);
      await page.screenshot({ path: `${SAIDA}/t280-tres-papeis-${largura}.png`, fullPage: false });
      await page.context().close();
    });

    test(`${largura}px — conta só morador: convites, checklist e nada de dono ou parceiro`, async ({ browser }) => {
      const page = await entrar(browser, morador.email, senha);
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
      const lista = page.locator('[data-testid="checklist-ativacao"][data-papel="morador"]');
      await expect(lista).toBeVisible({ timeout: 25_000 });
      await expect(lista.locator('[data-item="pedido"]')).toContainText("Pedido não é contrato");
      await expect(page.locator('[data-testid="checklist-ativacao"][data-papel="proprietario"], [data-testid="checklist-ativacao"][data-papel="parceiro"]')).toHaveCount(0);
      await expect(page.getByTestId("inicio-proprietario")).toHaveCount(0);
      await page.screenshot({ path: `${SAIDA}/t280-morador-inicio-${largura}.png`, fullPage: false });

      await page.goto("/dashboard/conta/papeis", { waitUntil: "domcontentloaded" });
      const papeis = page.getByTestId("seus-papeis").locator("visible=true").first();
      await expect(papeis).toBeVisible({ timeout: 25_000 });
      await expect(papeis.locator('[data-papel="proprietario"]')).toHaveAttribute("data-ativo", "0");
      await expect(papeis.getByRole("link", { name: "Anunciar um imóvel" })).toBeVisible();
      await expect(papeis.getByRole("link", { name: "Quero ser parceiro" })).toBeVisible();

      // Mensagens: a conversa abre com o contexto no topo.
      await page.goto("/dashboard/mensagens", { waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: new RegExp(TITULO) }).first().click({ timeout: 25_000 });
      const ctx = page.getByTestId("conversa-contexto").locator("visible=true").first();
      await expect(ctx).toBeVisible({ timeout: 15_000 });
      await expect(ctx).toContainText(TITULO);
      await expect(ctx.getByTestId("conversa-contexto-tipo")).toBeVisible();
      await semRolagemLateral(page);
      await page.screenshot({ path: `${SAIDA}/t280-mensagens-contexto-${largura}.png`, fullPage: false });

      // "Falar com a Viva" nas telas de decisão do morador (sempre no mesmo lugar, com a promessa de atendimento).
      for (const rota of ["/dashboard/pedidos", "/dashboard/verificacao", "/dashboard/fechamento"]) {
        await page.goto(rota, { waitUntil: "domcontentloaded" });
        await expect(page.getByTestId("falar-com-a-viva").first()).toBeVisible({ timeout: 25_000 });
      }
      await page.context().close();
    });

    test(`${largura}px — Anunciar em 10 passos: rascunho antigo sem perder campo; sem a declaração das câmeras não publica`, async ({ browser }) => {
      await adm().from("properties").update({ draft_data: RASCUNHO_5_ETAPAS }).eq("id", ids.rascunho!);
      const { data: antes } = await adm().from("properties").select("draft_data").eq("id", ids.rascunho!).single();
      const page = await entrar(browser, tres.email, senha);
      await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 900 });
      await page.goto(`/dashboard/imoveis/novo?draft=${ids.rascunho}`, { waitUntil: "domcontentloaded" });
      // "O que encontramos" das 5 etapas reabre em "Detalhes do imóvel" ("Passo 4 de 10"), com os campos de antes.
      await noPasso(page, "detalhes", 30_000);
      // No computador, a prévia ao vivo ao lado já mostra o que o rascunho tinha (no celular ela não aparece).
      if (largura === 1280) await expect(page.getByTestId("novo-resumo").getByTestId("previa-titulo")).toHaveText("Rascunho T280 seis passos");
      else await expect(page.getByTestId("novo-resumo")).toBeHidden();
      await expect(page.getByTestId("cadastro-banheiros")).toHaveValue("1");
      await expect(page.getByTestId("cadastro-capacidade")).toHaveValue("3");
      await expect(page.getByTestId("cadastro-area")).toHaveValue("41");
      await page.screenshot({ path: `${SAIDA}/t280-anunciar-detalhes-${largura}.png`, fullPage: false });

      // O título saiu das Comodidades para o passo "Título e descrição".
      await page.goto(`/dashboard/imoveis/novo?draft=${ids.rascunho}&etapa=descricao`, { waitUntil: "domcontentloaded" });
      await noPasso(page, "descricao", 30_000);
      await expect(page.getByTestId("cadastro-titulo")).toHaveValue("Rascunho T280 seis passos");

      await page.goto(`/dashboard/imoveis/novo?draft=${ids.rascunho}&etapa=comodidades`, { waitUntil: "domcontentloaded" });
      await noPasso(page, "comodidades", 30_000);
      // MUDANÇA DECLARADA (E1328, etapa D — Passo 5 do protótipo e regra W-1): a Segurança é uma categoria dos extras (5.3)
      // e a declaração das câmeras mora na 5.2, ao lado do padrão mínimo.
      await naParteComodidades(page, 2);
      await expect(page.getByTestId("v2-obrigatorios").getByTestId("declaracao-sem-cameras")).toHaveAttribute("aria-checked", "false");
      await naParteComodidades(page, 3);
      await expect(page.getByTestId("v2-extras-seguranca").locator('input[type="checkbox"]')).toHaveCount(2);
      await semRolagemLateral(page);
      await page.screenshot({ path: `${SAIDA}/t280-anunciar-comodidades-${largura}.png`, fullPage: true });

      // Revisar: sem a declaração das câmeras, a privacidade fica pendente e o anúncio não publica.
      await page.goto(`/dashboard/imoveis/novo?draft=${ids.rascunho}&etapa=revisao`, { waitUntil: "domcontentloaded" });
      const revisar = page.getByTestId("etapa-revisar");
      await expect(revisar).toBeVisible({ timeout: 30_000 });
      // ASSERÇÃO ALTERADA (ORDEM-DUET-2165, frente 3): a grelha com data-itens/data-ok saiu do Passo 10 em ee37763d73
      // (Passo 10 real com a RevisaoVista) e 46a092085 (decisão de 06/12: a lista única de pendenciasParaPublicar). A
      // privacidade pendente é agora o item ROTULO_FALTA_PRIVACIDADE no grupo do Passo 5 (Comodidades) da lista do que falta.
      await expect(
        // Asserção alterada (E1436 fatia 1, 12/12): as comodidades juntam-se aos detalhes no Passo 4.
        // Asserção alterada (etapa 10: um "Resolver" por item, 11/12): o texto do item mora no <span> da linha, ao lado do Resolver.
        revisar.getByTestId("v2-revisao-falta").getByTestId("v2-revisao-passo-4").locator("ul > li > span").filter({ hasText: /^Declaração de privacidade \(sem câmeras dentro do imóvel\)$/ }),
      ).toHaveCount(1);
      await expect(page.getByTestId("publicar-anuncio")).toBeDisabled();

      // Nenhum campo salvo antes se perdeu: o rascunho no banco mantém tudo (só a etapa muda de ordem).
      await page.waitForTimeout(3_000);
      const { data: depois } = await adm().from("properties").select("draft_data").eq("id", ids.rascunho!).single();
      const a = antes!.draft_data as Record<string, unknown>;
      const d = depois!.draft_data as Record<string, unknown>;
      for (const k of ["street", "numero", "neighborhood", "city", "bathrooms", "maxGuests", "areaM2", "title", "description", "monthlyPrice"]) expect(d[k], k).toEqual(a[k]);
      expect(d.garantias).toMatchObject({ caucao_avista: true });
      expect(d.amenityKeys).toMatchObject({ ar_condicionado: true });
      await page.context().close();
    });
  }

  test("perfil público sem CPF, telefone nem e-mail; calendários com o mesmo componente", async ({ browser }) => {
    const anon = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const p = await anon.newPage();
    const r = await p.goto(`/proprietario/${ids.tres}`, { waitUntil: "domcontentloaded" });
    expect(r?.status()).toBe(200);
    const html = await p.content();
    const { data: perfil } = await adm().from("profiles").select("cpf").eq("id", ids.tres!).single();
    expect(html).not.toContain(tres.email);
    expect(html).not.toContain(TELEFONE_LAB.replace(/\D/g, "").slice(-8));
    expect(html).not.toContain(TELEFONE_LAB);
    if (perfil?.cpf) expect(html).not.toContain(String(perfil.cpf).replace(/\D/g, ""));
    await anon.close();

    const page = await entrar(browser, tres.email, senha);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`/dashboard/imoveis/${ids.imovel}/editar`, { waitUntil: "domcontentloaded" });
    await expect(async () => {
      const cal = page.locator('[data-testid="calendario-mes"][data-tipo="disponibilidade"]');
      if ((await cal.count()) === 0) await page.getByText(/Disponibilidade|Calendário/).first().click({ timeout: 2_000 }).catch(() => {});
      await expect(cal.first()).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
    await page.goto("/dashboard/parceiro", { waitUntil: "domcontentloaded" });
    await expect(page.locator('[data-testid="calendario-mes"][data-tipo="agenda"]').first()).toBeVisible({ timeout: 25_000 });
    await expect(page.getByTestId("calendario-legenda").first()).toBeVisible();
    await page.screenshot({ path: `${SAIDA}/t280-agenda-parceiro-1280.png`, fullPage: false });
    await page.context().close();
  });
});
