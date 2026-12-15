import { test, expect, type Browser, type Locator, type Page } from "@playwright/test";
import { abrirAbreFecha } from "../fixtures/abre-fecha";
import { authFile } from "../fixtures/auth";
import { hasAccount } from "../fixtures/accounts";
import { confirmarPadraoMinimo, continuarAte, naParteComodidades } from "../fixtures/cadastro";
import {
  NO_LABORATORIO,
  adm,
  apagarContas,
  criarConta,
  criarImovelPronto,
  criarLead,
  entrar,
  novaSenha,
  novoSufixo,
  tornarContratoVigente,
} from "../fixtures/laboratorio";
import { CHAVES_CONFORTO, ITENS_CONFORTO } from "../../../src/config/conforto-minimo";

/*
  T288 — Prompt 59-A: a exibição do padrão mínimo e do compromisso de manutenção, a 390 e 1280 px. Só no laboratório.
   1. Cadastro: o bloco "Padrão mínimo da Viva" no passo Comodidades (os itens da lista, critério em uma linha); faltando item, a
      Revisão diz "Falta confirmar: …" ao lado do Publicar e o "Confirmar agora" volta ao bloco; completo, some.
   2. Painel do dono: "Confirme o padrão mínimo de [imóvel] até [data]" (a linha é o link para confirmar) e a pendência
      de conforto da entrada com o prazo, em "Hoje você tem N decisões".
   3. Conferência de entrada: "não confere" abre o texto curto e a foto opcional.
   4. Página do imóvel: "Padrão mínimo da Viva: confirmado pelo proprietário" + "O que é o padrão mínimo", o compromisso
      de manutenção com o texto exato e, no cartão do proprietário, a taxa (3 chamados resolvidos: 2 no prazo → 67%).
   5. Chamado nos 4 estados (no prazo, vencido, resolvido no prazo, fora do prazo); o dono vê "Chamar um parceiro de
      manutenção" só no vencido; o morador vê "Confirmar solução" / "Ainda não resolveu" com o "Responda até".
   6. Admin: "manutenção fora do prazo" e "pendência de conforto contestada" no topo das decisões; a fila decide
      procedente / improcedente.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.59a.${sufixo}@lab.vivanomads.test`, nome: "Regina Padrão", role: "owner" as const };
const inquilino = { email: `inq.59a.${sufixo}@lab.vivanomads.test`, nome: "Caio Padrão", role: "tenant" as const };
const T = {
  rascunho: `Studio do cadastro 59-A ${sufixo}`,
  antigo: `Loft sem padrão 59-A ${sufixo}`,
  casa: `Casa do compromisso 59-A ${sufixo}`,
};
// E817: a régua única (resposta e solução da urgência, com os exemplos).
const COMPROMISSO_RESUMO = "Urgente (sem água, sem luz, vazamento): resposta em até 4 h, solução provisória em até 24 h e definitiva em até 72 h";
const H = 3_600_000;
const LARGURAS = [390, 1280] as const;
const ORDENS = {
  no_prazo: `Lâmpada da sala queimada (${sufixo}).`,
  vencido: `Torneira da cozinha pingando (${sufixo}).`,
  resolvido_no_prazo: `Fechadura do quarto emperrada (${sufixo}).`,
  resolvido_fora: `Descarga sem parar de correr (${sufixo}).`,
};
const ids: { dono?: string; inquilino?: string; rascunho?: string; antigo?: string; casa?: string; lead?: string; contrato?: string } = {};

async function semRolagemLateral(page: Page) {
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sobra, "sem rolagem lateral").toBeLessThanOrEqual(1);
}

async function largura(page: Page, w: number) {
  await page.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
}

async function admin(browser: Browser, w: number): Promise<Page> {
  const ctx = await browser.newContext({ storageState: authFile("admin"), viewport: { width: w, height: 900 }, timezoneId: "America/Sao_Paulo" });
  return ctx.newPage();
}

/** Um primário por tela: dentro do trecho, no máximo um botão com o estilo primário (bg-forest cheio). */
async function noMaximoUmPrimario(trecho: Locator, nome: string) {
  const n = await trecho.evaluate((el) =>
    [...el.querySelectorAll("button, a")].filter((b) => /(^|\s)bg-(forest|gold)(\s|$)/.test(b.className) && (b as HTMLElement).offsetParent).length,
  );
  expect(n, `${nome}: no máximo um primário`).toBeLessThanOrEqual(1);
}

test.describe("T288 — Prompt 59-A: padrão mínimo e compromisso de manutenção na tela", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório (banco local + chave de serviço).");
  test.skip(!hasAccount("admin"), "conta de admin do laboratório não configurada");
  test.describe.configure({ mode: "serial", timeout: 240_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.inquilino = await criarConta(inquilino, senha);
    ids.rascunho = await criarImovelPronto(ids.dono, T.rascunho, { semConforto: true });
    // O assistente lê o rascunho de draft_data: título, valor mensal e garantia preenchidos, para o Continuar chegar à Revisão.
    await adm().from("properties").update({ draft_data: { title: T.rascunho, monthlyPrice: "3200", garantias: { caucao: true }, step: 3, ordemEtapas: 4, etapaMax: 5 } }).eq("id", ids.rascunho!);
    ids.antigo = await criarImovelPronto(ids.dono, T.antigo, { ativo: true, semConforto: true });
    ids.casa = await criarImovelPronto(ids.dono, T.casa, { ativo: true });
    ids.lead = await criarLead(ids.dono, ids.inquilino, ids.casa, true);
    const { data, error } = await adm()
      .from("contratos")
      .insert({
        property_id: ids.casa,
        tenant_id: ids.inquilino,
        lead_id: ids.lead,
        owner_plan: "essential",
        faixa: "temporada",
        prazo_total_dias: 60,
        aluguel_mensal: 3200,
        tamanho_bloco_meses: 2,
        comissao_percent: 0.08,
        comissao_valor: 512,
        qtd_ocupantes: 1,
        status: "ativo",
        garantia: "caucao",
      })
      .select("id")
      .single();
    if (error) throw error;
    ids.contrato = data.id as string;
    await tornarContratoVigente(ids.contrato, ids.dono, 3200);

    // Prazo de adequação do anúncio antigo e duas pendências da entrada (uma aberta, uma contestada pelo dono).
    const agora = Date.now();
    const { error: eAdeq } = await adm().from("conforto_adequacao").upsert({ property_id: ids.antigo, prazo_ate: new Date(agora + 20 * 24 * H).toISOString(), lembretes: [], pausado_em: null });
    if (eAdeq) throw eAdeq;
    const { error: ePend } = await adm().from("conforto_pendencias").insert([
      { property_id: ids.casa, contrato_id: ids.contrato, chave: CHAVES_CONFORTO[1], status: "aberta", prazo_ate: new Date(agora + 5 * 24 * H).toISOString(), texto_morador: "Não conferiu na entrada." },
      {
        property_id: ids.casa,
        contrato_id: ids.contrato,
        chave: CHAVES_CONFORTO[3],
        status: "contestada",
        prazo_ate: new Date(agora + 5 * 24 * H).toISOString(),
        texto_morador: `Item ausente (${sufixo}).`,
        contestada_em: new Date(agora).toISOString(),
        motivo_contestacao: "O item estava no imóvel na entrega.",
      },
    ]);
    if (ePend) throw ePend;

    // Os 4 estados do chamado (2 resolvidos; o 3º entra no teste 4, para a taxa).
    const base = { property_id: ids.casa, tenant_id: ids.inquilino, owner_id: ids.dono, category: "outros" };
    const iso = (ms: number) => new Date(ms).toISOString();
    const { error: eOrd } = await adm()
      .from("service_orders")
      .insert([
        { ...base, priority: "baixa", description: ORDENS.no_prazo, status: "aberto", opened_at: iso(agora - 2 * H), first_response_at: iso(agora - H) },
        { ...base, priority: "media", description: ORDENS.vencido, status: "em_andamento", opened_at: iso(agora - 100 * H), first_response_at: iso(agora - 99 * H) },
        {
          ...base,
          priority: "media",
          description: ORDENS.resolvido_no_prazo,
          status: "resolvido",
          opened_at: iso(agora - 10 * H),
          first_response_at: iso(agora - 9 * H),
          solucao_marcada_em: iso(agora - H),
          resolved_at: iso(agora - H),
        },
        {
          ...base,
          priority: "media",
          description: ORDENS.resolvido_fora,
          status: "resolvido",
          opened_at: iso(agora - 200 * H),
          first_response_at: iso(agora - 199 * H),
          solucao_marcada_em: iso(agora - 100 * H),
          resolved_at: iso(agora - 100 * H),
          solucao_confirmada_em: iso(agora - 90 * H),
        },
      ]);
    if (eOrd) throw eOrd;
  });

  test.afterAll(async () => {
    if (ids.casa) await adm().from("service_orders").delete().eq("property_id", ids.casa);
    if (ids.contrato) await adm().from("contratos").delete().eq("id", ids.contrato);
    await apagarContas([ids.dono, ids.inquilino]);
  });

  test("1. cadastro: o bloco no passo Comodidades e o 'Falta confirmar' junto do Publicar", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    for (const w of LARGURAS) {
      await largura(page, w);
      await page.goto(`/dashboard/imoveis/novo?draft=${ids.rascunho}&etapa=comodidades`, { waitUntil: "domcontentloaded" });
      // MUDANÇA DECLARADA (E1328, etapa D): o Passo 5 em três partes — o padrão mínimo é a parte 2 (a vista do
      // protótipo: "Estes itens são exigidos para publicar.", os 12 itens numa lista de verificar).
      await naParteComodidades(page, 2);
      const bloco = page.getByTestId("conforto-checklist");
      await expect(bloco).toBeVisible({ timeout: 30_000 });
      await expect(bloco).toContainText("Estes itens são exigidos para publicar.");
      for (const i of ITENS_CONFORTO) {
        const item = page.getByTestId(`v2-padrao-${i.chave}`);
        await expect(item.getByRole("checkbox")).toBeVisible();
        await expect(item).toContainText(i.rotulo);
        await expect(item).toContainText(i.criterio);
      }
      // Faltando 2 itens (marca um a um: o rascunho guarda o que foi marcado na largura anterior).
      await expect(bloco.locator('input[type="checkbox"]').first()).toBeEnabled({ timeout: 20_000 });
      for (const k of CHAVES_CONFORTO) await page.getByTestId(`v2-padrao-${k}`).getByRole("checkbox").setChecked(k !== CHAVES_CONFORTO[0] && k !== CHAVES_CONFORTO[4]);
      await expect(bloco).toHaveAttribute("data-faltam", "2");
      await semRolagemLateral(page);
      await page.screenshot({ path: `tests/laboratorio/saida/t288-1-comodidades-faltando-${w}.png`, fullPage: true });

      // 10 passos: das Comodidades à Revisão são 5 "Continuar" (Regras, Descrição, Preço, Disponibilidade, Revisão).
      await continuarAte(page, "comodidades", "revisao");
      // E260: o que falta mora só na lista de conferência (a linha de Comodidades), sem o "Falta confirmar" repetido.
      // E1328 (etapa D — Passo 10): a lista nova (`v2-revisao-falta`) tem um grupo por passo com pendência, um item por
      // falta; o padrão mínimo é um item do grupo do Passo 5 (Comodidades), com quantos faltam.
      // Asserção alterada (E1436 fatia 1, 12/12): as comodidades juntam-se aos detalhes no Passo 4 (id "detalhes").
      const linhaConforto = page.getByTestId("v2-revisao-passo-4").locator("ul > li").filter({ hasText: "Padrão mínimo da Viva confirmado" });
      // Asserção alterada (Etapa 10 aprovada, coordenador 11/12): a linha tem o texto do item e um "Resolver" ao lado.
      await expect(linhaConforto.locator("span").first()).toHaveText("Padrão mínimo da Viva confirmado (faltam 2 itens)", { timeout: 20_000 });
      await expect(linhaConforto.getByRole("button", { name: "Resolver", exact: true })).toHaveCount(1);
      await expect(page.getByTestId("publicar-falta")).toHaveCount(0);
      await expect(page.getByTestId("publicar-anuncio")).toBeDisabled();
      await semRolagemLateral(page);
      await page.screenshot({ path: `tests/laboratorio/saida/t288-1-revisao-falta-${w}.png`, fullPage: true });

      // O "Resolver" da linha volta ao bloco; completo, o padrão mínimo sai da lista.
      await page.getByTestId("conferencia-resolver-detalhes").click();
      // MUDANÇA DECLARADA (E1328, etapa D): o Passo 5 em três partes — o "Resolver" abre a parte 2.
      await expect(page.getByTestId("v2-sobretitulo")).toHaveText("Comodidades · 2 de 3", { timeout: 20_000 });
      await confirmarPadraoMinimo(page);
      await continuarAte(page, "comodidades", "revisao");
      // Completo: a linha do padrão mínimo some; o que ainda falta no rascunho de teste continua listado ao lado.
      await expect(page.getByTestId("v2-revisao-falta")).toBeVisible({ timeout: 20_000 });
      await expect(linhaConforto).toHaveCount(0);
      await semRolagemLateral(page);
      await page.screenshot({ path: `tests/laboratorio/saida/t288-1-revisao-completa-${w}.png`, fullPage: true });
    }
    await page.context().close();
  });

  test("2. painel do dono: aviso do padrão mínimo e pendência de conforto com prazo", async ({ browser }) => {
    // PROP-6 (Início do dono, modo dono por padrão): o topo mostra UMA faixa, a pendência mais urgente; a lista completa
    // de decisões ("lista-decisoes") não aparece mais no modo dono. Aqui a mais urgente é a manutenção vencida (atrasada
    // pesa antes de prazo). O aviso do padrão mínimo segue chegando pela própria tela do imóvel.
    const page = await entrar(browser, dono.email, senha);
    for (const w of LARGURAS) {
      await largura(page, w);
      await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
      const alerta = page.getByTestId("inicio-dono-alerta");
      await expect(alerta).toContainText(`fora do prazo de solução em ${T.casa}`, { timeout: 30_000 });
      await expect(alerta).toHaveAttribute("href", "/dashboard/solicitacoes");
      await semRolagemLateral(page);
      await page.screenshot({ path: `tests/laboratorio/saida/t288-2-painel-dono-${w}.png`, fullPage: true });
    }
    // A confirmação do padrão mínimo do imóvel em adequação.
    await page.goto(`/dashboard/imoveis/${ids.antigo}/conforto`, { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("conforto-checklist")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Padrão mínimo da Viva");
    await page.context().close();
  });

  test("3. conferência de entrada: 'não confere' abre o texto curto e a foto opcional", async ({ browser }) => {
    const page = await entrar(browser, inquilino.email, senha);
    const k = CHAVES_CONFORTO[2];
    for (const w of LARGURAS) {
      await largura(page, w);
      await page.goto(`/dashboard/locacoes/${ids.contrato}`, { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("conforto-entrada-form")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId(`conforto-texto-${k}`)).toHaveCount(0);
      await page.getByTestId(`conforto-nao-confere-${k}`).check();
      await expect(page.getByTestId(`conforto-texto-${k}`)).toBeVisible();
      await expect(page.getByTestId(`conforto-foto-${k}`)).toHaveCount(1);
      await page.getByTestId(`conforto-texto-${k}`).fill("Chuveiro só sai frio.");
      await page.getByTestId(`conforto-entrada-item-${k}`).scrollIntoViewIfNeeded();
      await semRolagemLateral(page);
      await page.screenshot({ path: `tests/laboratorio/saida/t288-3-entrada-nao-confere-${w}.png`, fullPage: true });
    }
    await page.context().close();
  });

  test("4. página do imóvel: padrão mínimo confirmado, compromisso de manutenção e taxa do proprietário", async ({ browser }) => {
    // A página pública guarda o resultado por até 60 s: cada caso visita um imóvel que ainda não foi aberto.
    // Com 2 chamados resolvidos, a taxa fica oculta; o imóvel sem o padrão confirmado mostra só o compromisso.
    for (const w of LARGURAS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 } });
      const page = await ctx.newPage();
      await page.goto(`/imoveis/${ids.antigo}`, { waitUntil: "domcontentloaded" });
      // E98-A: o compromisso é a linha "Manutenção" do Bom saber; sem o padrão confirmado, o bloco do padrão some.
      await expect(page.getByTestId("bom-saber-manutencao")).toContainText(COMPROMISSO_RESUMO, { timeout: 30_000 });
      await expect(page.getByTestId("padrao-minimo-imovel")).toHaveCount(0);
      await expect(page.getByTestId("proprietario-manutencao-prazo")).toHaveCount(0);
      await ctx.close();
    }

    // O 3º chamado resolvido (2 no prazo de 3 → 67%).
    const agora = Date.now();
    const { error } = await adm().from("service_orders").insert({
      property_id: ids.casa,
      tenant_id: ids.inquilino,
      owner_id: ids.dono,
      category: "outros",
      priority: "baixa",
      description: `Prateleira solta (${sufixo}).`,
      status: "resolvido",
      opened_at: new Date(agora - 300 * H).toISOString(),
      first_response_at: new Date(agora - 299 * H).toISOString(),
      solucao_marcada_em: new Date(agora - 290 * H).toISOString(),
      resolved_at: new Date(agora - 290 * H).toISOString(),
      solucao_confirmada_em: new Date(agora - 280 * H).toISOString(),
    });
    if (error) throw error;

    for (const w of LARGURAS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 } });
      const page = await ctx.newPage();
      await page.goto(`/imoveis/${ids.casa}`, { waitUntil: "domcontentloaded" });
      const bloco = page.getByTestId("padrao-minimo-imovel");
      await expect(bloco).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId("padrao-minimo-confirmado")).toContainText("Padrão mínimo da Viva: confirmado pelo proprietário");
      await expect(page.getByTestId("compromisso-manutencao")).toHaveCount(0);
      // Asserções alteradas (E1351): a linha "Manutenção" e o "O que é o padrão mínimo" ficam abertos na página, sem janela.
      await expect(page.getByTestId("bom-saber-manutencao")).toContainText(COMPROMISSO_RESUMO);
      await expect(page.getByTestId("bom-saber-manutencao")).toContainText("resposta em até 72 h e solução em até 7 dias"); // E817: a régua por prioridade (baixa)
      await expect(page.getByTestId("proprietario-manutencao-prazo")).toContainText("Manutenção resolvida no prazo: 67%");
      await semRolagemLateral(page);
      await bloco.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `tests/laboratorio/saida/t288-4-imovel-${w}.png` });
      const oQueE = page.getByTestId("padrao-minimo-o-que-e");
      await expect(oQueE).toBeVisible();
      // Asserções alteradas (E1454 fatia 2, 12/12): o mockup aprovado fecha "Os N itens do padrão mínimo" num botão de
      // abrir e fechar; um toque abre a explicação e os itens ali mesmo, sem janela.
      const abrir = bloco.getByRole("button", { name: new RegExp(`Os ${ITENS_CONFORTO.length} itens do padrão mínimo`) });
      await expect(abrir).toHaveAttribute("aria-expanded", "false");
      await abrirAbreFecha(abrir);
      await expect(page.getByTestId(`padrao-minimo-item-${ITENS_CONFORTO[0].chave}`)).toBeVisible();
      await expect(oQueE).toContainText(`Os ${ITENS_CONFORTO.length} itens que todo imóvel da Viva tem.`);
      for (const i of ITENS_CONFORTO) await expect(page.getByTestId(`padrao-minimo-item-${i.chave}`)).toContainText(i.criterio);
      await oQueE.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `tests/laboratorio/saida/t288-4-o-que-e-${w}.png` });
      await ctx.close();
    }
  });

  test("5. chamado: os 4 estados, sem parceiro em nenhum e a resposta do morador em 48 h", async ({ browser }) => {
    const esperado = { no_prazo: "No prazo", vencido: "Vencido", resolvido_no_prazo: "Resolvido no prazo", resolvido_fora: "Fora do prazo" } as const;
    const donoPg = await entrar(browser, dono.email, senha);
    for (const w of LARGURAS) {
      await largura(donoPg, w);
      await donoPg.goto("/dashboard/solicitacoes", { waitUntil: "domcontentloaded" });
      for (const [estado, texto] of Object.entries(ORDENS) as [keyof typeof ORDENS, string][]) {
        const o = donoPg.getByTestId("ordem-manutencao").filter({ hasText: texto });
        // Asserção alterada (E1472, ponto 9): um estado só no cartão fechado; o prazo e a solução moram no detalhe (abre antes).
        await o.getByTestId("solicitacao-cartao").click();
        await expect(o.getByTestId("solucao-ordem")).toHaveAttribute("data-estado", estado, { timeout: 30_000 });
        await expect(o.getByTestId("solucao-estado")).toHaveText(esperado[estado]);
        await expect(o.getByTestId("solucao-ordem")).toContainText("Resolver até");
        // Asserção alterada (E1368, Gerente 09/12/2026): a Viva não oferece parceiros de manutenção — nenhum estado mostra o botão.
        await expect(o.getByTestId("ordem-chamar-parceiro")).toHaveCount(0);
      }
      const vencido = donoPg.getByTestId("ordem-manutencao").filter({ hasText: ORDENS.vencido });
      await expect(vencido).not.toContainText("parceiro de manutenção");
      await expect(vencido.getByTestId("prazo-ordem")).toContainText("Responder até");
      await semRolagemLateral(donoPg);
      await donoPg.screenshot({ path: `tests/laboratorio/saida/t288-5-chamados-dono-${w}.png`, fullPage: true });
    }
    await donoPg.context().close();

    const morador = await entrar(browser, inquilino.email, senha);
    for (const w of LARGURAS) {
      await largura(morador, w);
      await morador.goto("/dashboard/solicitacoes", { waitUntil: "domcontentloaded" });
      const o = morador.getByTestId("ordem-manutencao").filter({ hasText: ORDENS.resolvido_no_prazo });
      // Asserção alterada (E1472, ponto 9): um estado só no cartão fechado; o prazo e a solução moram no detalhe (abre antes).
      await o.getByTestId("solicitacao-cartao").click();
      await expect(o.getByTestId("solucao-estado")).toHaveText("Resolvido no prazo", { timeout: 30_000 });
      await expect(morador.getByTestId("ordem-chamar-parceiro")).toHaveCount(0);
      await expect(o.getByTestId("ordem-confirmar-solucao")).toHaveText("Confirmar solução");
      await expect(o.getByTestId("ordem-reabrir")).toHaveText("Ainda não resolveu");
      await expect(o.getByTestId("ordem-responder-ate")).toContainText("Responda até");
      await noMaximoUmPrimario(o, "chamado aberto do morador");
      // Fora da janela de 48 h (já confirmado), não há botões.
      const fora = morador.getByTestId("ordem-manutencao").filter({ hasText: ORDENS.resolvido_fora });
      await fora.getByTestId("solicitacao-cartao").click();
      await expect(fora.getByTestId("ordem-confirmar-solucao")).toHaveCount(0);
      await semRolagemLateral(morador);
      await morador.screenshot({ path: `tests/laboratorio/saida/t288-5-chamados-morador-${w}.png`, fullPage: true });
      await o.getByTestId("solicitacao-cartao").click();
      await fora.getByTestId("solicitacao-cartao").click();
    }
    await morador.context().close();
  });

  test("6. admin: as duas filas do 59 no topo das decisões e a decisão da contestação", async ({ browser }) => {
    for (const w of LARGURAS) {
      const a = await admin(browser, w);
      // E330/E474 (Central de Pendências): as filas do 59 ficam no topo da Central, cada uma com o número e o "Abrir".
      await a.goto("/admin/pendencias", { waitUntil: "domcontentloaded" });
      const topo = a.getByTestId("central-decisoes");
      await expect(topo.locator('li[data-decisao="manutencao_fora_prazo"]')).toBeVisible({ timeout: 30_000 });
      await expect(topo.locator('li[data-decisao="conforto_contestacoes"]')).toBeVisible();
      await expect(a.getByTestId("central-filtro-conforto_contestacoes")).toHaveText("Abrir");
      await semRolagemLateral(a);
      await a.screenshot({ path: `tests/laboratorio/saida/t288-6-admin-decisoes-${w}.png` });

      await a.getByTestId("central-filtro-conforto_contestacoes").click();
      const linha = a.getByTestId("contestacao-linha").filter({ hasText: T.casa });
      await expect(linha).toBeVisible({ timeout: 30_000 });
      await expect(linha.getByTestId("contestacao-procedente")).toBeVisible();
      await expect(linha.getByTestId("contestacao-improcedente")).toBeVisible();
      await semRolagemLateral(a);
      await a.screenshot({ path: `tests/laboratorio/saida/t288-6-admin-contestacoes-${w}.png`, fullPage: true });
      if (w === 1280) {
        await linha.getByTestId("contestacao-improcedente").click();
        await expect(a.getByTestId("contestacao-linha").filter({ hasText: T.casa })).toHaveCount(0, { timeout: 20_000 });
      }
      await a.context().close();
    }
    const { data } = await adm().from("conforto_pendencias").select("status").eq("contrato_id", ids.contrato!).eq("chave", CHAVES_CONFORTO[3]).single();
    expect(data?.status).toBe("improcedente");
  });
});
