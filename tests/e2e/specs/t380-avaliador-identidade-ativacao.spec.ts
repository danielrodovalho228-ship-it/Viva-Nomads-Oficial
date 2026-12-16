import { test, expect, type Browser, type Page } from "@playwright/test";
import { authFile } from "../fixtures/auth";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, novaSenha, novoSufixo, cnpjAleatorio } from "../fixtures/laboratorio";

/**
 * T380 — E35-B (funil do avaliador): a identidade verificada é requisito da ATIVAÇÃO, não do teste.
 *   1. Candidato SEM identidade: "Aprovar para teste" é aceito (vai a "em_teste"; o parceiro nasce em rascunho, sem página
 *      pública) e ele não entra no rodízio de pedido real.
 *   2. Com a avaliação de teste revisada mas sem identidade: ativar não existe na tela, que diz o que falta, um item por linha.
 *   3. Com a identidade confirmada (verificação simulada do laboratório) e o teste: ativar passa.
 *   4. Central, fatia 2c (Pista 3, #4632, F4): descredenciar pela função nova, com o critério e o fato concreto. O 1.º
 *      clique abre o direito de resposta; vencido o prazo, o 2.º descredencia e o registo guarda "credenciamento_recusado"
 *      com o motivo e o rótulo "Nome, Cidade".
 */
test.describe("T380 — E35-B: identidade na ativação do avaliador", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  const senha = novaSenha();
  const sufixo = novoSufixo();
  const cand = { email: `cand.t380.${sufixo}@lab.vivanomads.test`, nome: "Carla Candidata Lopes", role: "tenant" as const };
  const dono = { email: `dono.t380.${sufixo}@lab.vivanomads.test`, nome: "Davi Dono Teste", role: "owner" as const };
  const ids: Record<string, string> = {};

  const cred = async () => (await adm().from("avaliadores_credenciamento").select("id, numero_credenciado, status, parceiro_id").eq("id", ids.cred).single()).data as { id: string; numero_credenciado: string; status: string; parceiro_id: string | null };
  const registoDoCredenciamento = async () =>
    ((await adm().from("registo_acoes_equipe").select("acao, alvo_tipo, motivo, alvo_rotulo").eq("alvo_id", ids.cred!).order("id")).data ?? []) as { acao: string; alvo_tipo: string; motivo: string | null; alvo_rotulo: string }[];
  async function admin(browser: Browser): Promise<Page> {
    const ctx = await browser.newContext({ storageState: authFile("admin"), viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage();
    await p.goto("/admin/avaliadores", { waitUntil: "domcontentloaded" });
    return p;
  }

  test.beforeAll(async () => {
    ids.cand = await criarConta(cand, senha);
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ is_teste: true }).eq("id", ids.dono);
    ids.imovel = await criarImovelPronto(ids.dono, `Imóvel de teste t380 ${sufixo}`, { ativo: true });
    // Pedido de credenciamento já registrado (o envio pela tela é coberto no t314/t341), com os dados de parceiro.
    const { data: sol, error: eS } = await adm()
      .from("parceiro_solicitacoes")
      .insert({ user_id: ids.cand, email: cand.email, nome: cand.nome, tipo_pessoa: "pj", documento: cnpjAleatorio(), categorias: ["vistoria"], cidades: ["Uberlândia"], status: "pendente", origem: "conta" })
      .select("id")
      .single();
    if (eS) throw eS;
    const { data: n } = await adm().rpc("proximo_numero_avaliador", { p_sigla: "UDI" });
    const { data: c, error: eC } = await adm()
      .from("avaliadores_credenciamento")
      .insert({ user_id: ids.cand, solicitacao_id: sol!.id, cidade: "Uberlândia", numero_credenciado: n, status: "solicitado", experiencia_link: "https://portfolio.lab.vivanomads.test/t380", conduta_versao: "2026-10-23" })
      .select("id")
      .single();
    if (eC) throw eC;
    ids.cred = c!.id as string;
  });

  test.afterAll(async () => {
    if (!NO_LABORATORIO) return;
    await adm().from("vistoria_pedidos").delete().eq("property_id", ids.imovel ?? "");
    await adm().from("tenant_verifications").delete().eq("tenant_id", ids.cand ?? "");
    await apagarContas([ids.cand, ids.dono]);
  });

  test("1. sem identidade: aprovar para teste aceito; parceiro em rascunho; fora do rodízio real", async ({ browser }) => {
    test.setTimeout(120_000);
    const a = await admin(browser);
    const item = a.locator(`[data-testid="credenciamento-item"][data-numero="${(await cred()).numero_credenciado}"]`);
    await expect(item.getByTestId("credenciamento-pendencia")).toContainText("Na ativação");
    // E77: antes de aprovar, o cartão está em "A decidir" e conta no número do topo.
    const numeroTopo = a.getByTestId("avaliacoes-decidir").getByTestId("decidir-numero-credenciamentos");
    await expect(a.getByTestId("credenciamento-secao-a-decidir").locator(`[data-numero="${(await cred()).numero_credenciado}"]`)).toBeVisible();
    await expect(numeroTopo).not.toHaveAttribute("data-valor", "0");
    await item.getByTestId("decidir-em_teste").getByRole("button", { name: "Aprovar para teste" }).click();
    await expect.poll(async () => (await cred()).status, { timeout: 20_000 }).toBe("em_teste");
    // E77: em teste sai da seção e da contagem "a decidir" e aparece em "Em teste e credenciados".
    await a.reload({ waitUntil: "domcontentloaded" });
    const numero = (await cred()).numero_credenciado;
    await expect(a.getByTestId("credenciamento-secao-na-rede").locator(`[data-numero="${numero}"]`)).toHaveAttribute("data-status", "em_teste", { timeout: 20_000 });
    await expect(a.getByTestId("credenciamento-secao-na-rede")).toContainText("Em teste e credenciados");
    await expect(a.getByTestId("credenciamento-secao-a-decidir").locator(`[data-numero="${numero}"]`)).toHaveCount(0);
    // Um número, uma fonte: o topo é igual ao total da seção "A decidir" (outros testes do laboratório podem criar pedidos).
    const totalSecao = await a.getByTestId("credenciamento-secao-a-decidir").getAttribute("data-total");
    await expect(numeroTopo).toHaveAttribute("data-valor", totalSecao!);
    const c = await cred();
    const { data: parc } = await adm().from("parceiros").select("status").eq("id", c.parceiro_id!).single();
    expect(parc!.status).toBe("rascunho");
    // Central, fatia 2c (mockup, tela 10): a frase da decisão, e a aprovação no registo de acções, com quem a fez.
    await expect(a.getByTestId("credenciamento-central-nota")).toHaveText("Aprovar liga o avaliador às vistorias da cidade dele. Recusar diz o motivo, como nas outras filas.");
    expect(await registoDoCredenciamento()).toEqual([{ acao: "credenciamento_aprovado", alvo_tipo: "credenciamento", motivo: null, alvo_rotulo: "Carla Candidata Lopes, Uberlândia" }]);
    await a.context().close();
  });

  test("2. teste revisado sem identidade: ativar não existe, a tela lista o que falta", async ({ browser }) => {
    const { error } = await adm()
      .from("vistoria_pedidos")
      .insert({ property_id: ids.imovel, owner_id: ids.dono, cidade: "Uberlândia", porte: "q1_2", valor_tabela: 0, status: "laudo_emitido", avaliador_id: ids.cred, teste: true });
    expect(error).toBeNull();
    const a = await admin(browser);
    const item = a.locator(`[data-testid="credenciamento-item"][data-numero="${(await cred()).numero_credenciado}"]`);
    await expect(item.getByTestId("decidir-ativo-bloqueado")).toContainText("A identidade ainda não foi confirmada.");
    await expect(item.getByTestId("decidir-ativo-bloqueado")).not.toContainText("A avaliação de teste ainda não foi feita e revisada.");
    await expect(item.getByTestId("decidir-ativo")).toHaveCount(0);
    expect((await cred()).status).toBe("em_teste");
    await a.context().close();
  });

  test("3. com identidade confirmada e o teste: ativar passa", async ({ browser }) => {
    await adm().from("tenant_verifications").insert({ tenant_id: ids.cand, caf_result: { identity: true, document: true, liveness: true, light: "green", simulado: true }, traffic_light: "green", valid_until: new Date(Date.now() + 365 * 86_400_000).toISOString() });
    const a = await admin(browser);
    const item = a.locator(`[data-testid="credenciamento-item"][data-numero="${(await cred()).numero_credenciado}"]`);
    await expect(item.getByTestId("decidir-ativo-bloqueado")).toHaveCount(0);
    await item.getByTestId("decidir-ativo").getByRole("button", { name: "Aprovar o teste (ativar)" }).click();
    await expect.poll(async () => (await cred()).status, { timeout: 20_000 }).toBe("ativo");
    // Central, fatia 2c: a ativação é a segunda aprovação no registo; ativado_em fica marcado, como antes.
    expect((await registoDoCredenciamento()).map((r) => r.acao)).toEqual(["credenciamento_aprovado", "credenciamento_aprovado"]);
    const { data: ativ } = await adm().from("avaliadores_credenciamento").select("ativado_em, decidido_por").eq("id", ids.cred).single();
    expect(ativ!.ativado_em).not.toBeNull();
    expect(ativ!.decidido_por).not.toBeNull();
    await a.context().close();
  });

  test("4. descredenciar com o critério e o fato: o direito de resposta, depois o registo com o motivo", async ({ browser }) => {
    test.setTimeout(120_000);
    const FATO = `Faltou a 3 visitas agendadas sem avisar o proprietário (t380 ${sufixo}).`;
    const descredenciar = async (a: Page) => {
      const form = a.locator(`[data-testid="credenciamento-item"][data-numero="${(await cred()).numero_credenciado}"]`).getByTestId("decidir-descredenciado");
      await form.getByTestId("descredenciar-criterio").selectOption("ausencia_sem_aviso");
      await form.getByPlaceholder("Fato concreto que atingiu o critério").fill(FATO);
      await form.getByRole("button", { name: "Descredenciar" }).click();
    };
    const a = await admin(browser);
    await descredenciar(a);
    // 1.º clique: abre o direito de resposta; nada é decidido nem registado.
    await expect.poll(async () => ((await adm().from("avaliadores_credenciamento").select("resposta_ate").eq("id", ids.cred).single()).data as { resposta_ate: string | null }).resposta_ate, { timeout: 20_000 }).not.toBeNull();
    expect((await cred()).status).toBe("ativo");
    expect((await registoDoCredenciamento()).map((r) => r.acao)).toEqual(["credenciamento_aprovado", "credenciamento_aprovado"]);
    // O prazo vence (o laboratório adianta o relógio do pedido) e o 2.º clique descredencia pela função nova.
    await adm().from("avaliadores_credenciamento").update({ resposta_ate: new Date(Date.now() - 60_000).toISOString() }).eq("id", ids.cred);
    await a.reload({ waitUntil: "domcontentloaded" });
    await descredenciar(a);
    await expect.poll(async () => (await cred()).status, { timeout: 20_000 }).toBe("descredenciado");
    const registo = await registoDoCredenciamento();
    expect(registo.map((r) => r.acao)).toEqual(["credenciamento_aprovado", "credenciamento_aprovado", "credenciamento_recusado"]);
    expect(registo[2]).toEqual({ acao: "credenciamento_recusado", alvo_tipo: "credenciamento", motivo: FATO, alvo_rotulo: "Carla Candidata Lopes, Uberlândia" });
    const { data: fim } = await adm().from("avaliadores_credenciamento").select("motivo, criterio_descredenciamento, decidido_por").eq("id", ids.cred).single();
    expect(fim).toEqual({ motivo: FATO, criterio_descredenciamento: "ausencia_sem_aviso", decidido_por: expect.any(String) });
    await a.context().close();
  });
});
