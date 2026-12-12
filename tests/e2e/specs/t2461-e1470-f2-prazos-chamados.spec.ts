import { test, expect } from "@playwright/test";
import {
  NO_LABORATORIO,
  adm,
  apagarContas,
  criarConta,
  criarImovelPronto,
  entrar,
  novaSenha,
  novoSufixo,
} from "../fixtures/laboratorio";

/**
 * T2461 — E1470 F2: prazos e avisos dos chamados da estadia. Contas NOVAS: dono com imóvel; morador com estadia a
 * decorrer e um chamado NORMAL aberto há 30 horas sem resposta (prazo de 24 h passado).
 *  1. O morador vê "Prazo passado" no chamado e pede ajuda à Viva; o pedido fica dito e não se repete.
 *  2. O proprietário vê o mesmo prazo passado, o histórico diz que a moradora pediu ajuda, e pede também.
 *  3. A Central recebe o chamado ligado (estava com a IA, em p3) subido de prioridade e com uma pessoa da equipe como responsável.
 */
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = {
  email: `dono.prazo.${sufixo}@lab.vivanomads.test`,
  nome: "Otávio Prazos",
  role: "owner" as const,
};
const morador = {
  email: `mor.prazo.${sufixo}@lab.vivanomads.test`,
  nome: "Iara Prazos",
  role: "tenant" as const,
};
const ids: {
  dono?: string;
  morador?: string;
  imovel?: string;
  agora?: string;
  ordem?: string;
  chamado?: string;
} = {};
const descricao = `O chuveiro não esquenta desde ontem (${sufixo}).`;
const dia = (d: Date) => d.toISOString().slice(0, 10);
const DIA_MS = 86_400_000;

async function contrato(imovel: string, inicio: Date) {
  const { data, error } = await adm()
    .from("contratos")
    .insert({
      property_id: imovel,
      tenant_id: ids.morador,
      owner_plan: "essential",
      faixa: "temporada",
      prazo_total_dias: 60,
      aluguel_mensal: 3200,
      tamanho_bloco_meses: 2,
      comissao_percent: 0.08,
      comissao_valor: 256,
      qtd_ocupantes: 1,
      status: "ativo",
      garantia: "caucao",
      assinado_proprietario_em: new Date().toISOString(),
      assinado_inquilino_em: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) throw error;
  const fim = new Date(inicio.getTime() + 60 * DIA_MS);
  const { data: bloco, error: eB } = await adm()
    .from("contrato_blocos")
    .insert({
      contrato_id: data.id,
      numero_bloco: 1,
      inicio: dia(inicio),
      fim: dia(fim),
      meses: 2,
      valor: 6400,
      caucao: 3200,
      status: "ativo",
    })
    .select("id")
    .single();
  if (eB) throw eB;
  const { error: eP } = await adm()
    .from("pagamentos_bloco")
    .insert({
      bloco_id: bloco.id,
      contrato_id: data.id,
      tipo: "aluguel",
      valor: 3200,
      data_pagamento: dia(new Date()),
      marcado_por: ids.dono,
      confirmado_pelo_inquilino: true,
      confirmado_em: new Date().toISOString(),
    });
  if (eP) throw eP;
  return data.id as string;
}

test.describe("T2461 — E1470 F2: prazos e avisos", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.morador = await criarConta(morador, senha);
    ids.imovel = await criarImovelPronto(
      ids.dono,
      `Studio dos prazos ${sufixo}`,
      { ativo: true },
    );
    ids.agora = await contrato(ids.imovel, new Date(Date.now() - 3 * DIA_MS));
    const aberta = new Date(Date.now() - 30 * 3_600_000).toISOString();
    const { data: so, error } = await adm()
      .from("service_orders")
      .insert({
        contrato_id: ids.agora,
        property_id: ids.imovel,
        tenant_id: ids.morador,
        owner_id: ids.dono,
        category: "hidraulica",
        priority: "media",
        description: descricao,
        status: "aberto",
        opened_at: aberta,
      })
      .select("id")
      .single();
    if (error) throw error;
    ids.ordem = so.id as string;
    const { data: ch, error: eC } = await adm()
      .from("chamados")
      .insert({
        usuario_id: ids.morador,
        tipo: "manutencao",
        categoria: "hidraulica",
        prioridade: "p3",
        canal: "site",
        assunto: "Manutenção: chuveiro",
        contexto_tipo: "manutencao",
        contexto_id: ids.ordem,
        service_order_id: ids.ordem,
        responsavel_tipo: "ia",
        prazo_primeira_resposta: aberta,
        prazo_resolucao: new Date(Date.now() + 3 * DIA_MS).toISOString(),
      })
      .select("id")
      .single();
    if (eC) throw eC;
    ids.chamado = ch.id as string;
  });

  test.afterAll(async () => {
    if (ids.agora) await adm().from("contratos").delete().eq("id", ids.agora);
    if (ids.morador)
      await adm().from("chamados").delete().eq("usuario_id", ids.morador);
    await apagarContas([ids.dono, ids.morador]);
  });

  test("1. o morador vê o prazo passado e pede ajuda à Viva, uma vez", async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const page = await entrar(browser, morador.email, senha);
    await page.goto(`/dashboard/estadia/${ids.agora}/chamados`, {
      waitUntil: "domcontentloaded",
    });
    const cartao = page
      .getByTestId("ordem-manutencao")
      .filter({ hasText: descricao });
    await expect(cartao.getByTestId("ordem-prazo-passado")).toHaveText(
      "Prazo passado",
      { timeout: 20_000 },
    );
    await cartao.getByTestId("solicitacao-cartao").click();
    await expect(cartao.getByTestId("ordem-pedir-ajuda")).toContainText(
      "Os dois lados podem pedir ajuda à Viva.",
    );
    await cartao.getByTestId("ordem-pedir-ajuda-botao").click();
    await expect(cartao.getByTestId("ordem-ajuda-pedida")).toContainText(
      "a equipe da Viva foi avisada",
      { timeout: 15_000 },
    );
    await page.reload({ waitUntil: "domcontentloaded" });
    const deNovo = page
      .getByTestId("ordem-manutencao")
      .filter({ hasText: descricao });
    await deNovo.getByTestId("solicitacao-cartao").click();
    await expect(deNovo.getByTestId("ordem-ajuda-pedida")).toBeVisible({
      timeout: 20_000,
    });
    await expect(deNovo.getByTestId("ordem-pedir-ajuda-botao")).toHaveCount(0);
    await page.close();
  });

  test("2. o proprietário vê o mesmo prazo passado e o pedido da moradora, e pede também", async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const page = await entrar(browser, dono.email, senha);
    await page.goto(`/dashboard/estadia/${ids.agora}/chamados`, {
      waitUntil: "domcontentloaded",
    });
    const cartao = page
      .getByTestId("ordem-manutencao")
      .filter({ hasText: descricao });
    await expect(cartao.getByTestId("ordem-prazo-passado")).toBeVisible({
      timeout: 20_000,
    });
    await cartao.getByTestId("solicitacao-cartao").click();
    await expect(cartao).toContainText("pediu ajuda à Viva", {
      timeout: 15_000,
    });
    await cartao.getByTestId("ordem-pedir-ajuda-botao").click();
    await expect(cartao.getByTestId("ordem-ajuda-pedida")).toBeVisible({
      timeout: 15_000,
    });
    await page.close();
  });

  test("3. a Central recebe o chamado ligado subido e com responsável humano; um pedido por lado", async () => {
    const { data: ch } = await adm()
      .from("chamados")
      .select("prioridade, responsavel_tipo")
      .eq("id", ids.chamado!)
      .single();
    expect(ch?.responsavel_tipo).toBe("humano");
    expect(["p1", "p2"]).toContain(ch?.prioridade);
    const { count } = await adm()
      .from("service_order_eventos")
      .select("id", { count: "exact", head: true })
      .eq("service_order_id", ids.ordem!)
      .eq("tipo", "ajuda_pedida");
    expect(count).toBe(2);
  });
});
