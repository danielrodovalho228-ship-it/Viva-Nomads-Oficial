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
import { authFile } from "../fixtures/auth";

/**
 * T2462 — E1470 F3: resolução e equipa dos chamados da estadia. Contas NOVAS: dono com imóvel; morador com estadia a
 * decorrer e três chamados: (A) NORMAL aberto há 30 h sem resposta e ligado a um chamado da Central; (B) resolvido pelo
 * proprietário há 3 dias; (C) aberto há 1 hora.
 *  1. A Central vê o mesmo chamado A (a conversa e a caixa da equipe) e a equipe fala com os dois lados.
 *  2. A moradora lê a equipe no chamado A ("Equipe Viva") e o aviso de que a equipe está no chamado.
 *  3. No chamado B (3 dias depois do "resolvido"), a moradora ainda confirma ou reabre: a janela é de 7 dias.
 *  4. A moradora encerra o chamado C com motivo; o proprietário lê o motivo e não tem como encerrar.
 */
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = {
  email: `dono.res.${sufixo}@lab.vivanomads.test`,
  nome: "Otávio Resolução",
  role: "owner" as const,
};
const morador = {
  email: `mor.res.${sufixo}@lab.vivanomads.test`,
  nome: "Iara Resolução",
  role: "tenant" as const,
};
const ids: {
  dono?: string;
  morador?: string;
  imovel?: string;
  agora?: string;
  a?: string;
  b?: string;
  c?: string;
  chamado?: string;
} = {};
const textoA = `O chuveiro não esquenta (${sufixo}).`;
const textoB = `A lâmpada da sala queimou (${sufixo}).`;
const textoC = `A internet caiu de manhã (${sufixo}).`;
const falaDaEquipe = `Olá aos dois, a equipe da Viva acompanha este chamado (${sufixo}).`;
const H = 3_600_000;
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

async function ordem(campos: Record<string, unknown>): Promise<string> {
  const { data, error } = await adm()
    .from("service_orders")
    .insert({
      contrato_id: ids.agora,
      property_id: ids.imovel,
      tenant_id: ids.morador,
      owner_id: ids.dono,
      priority: "media",
      status: "aberto",
      ...campos,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

test.describe("T2462 — E1470 F3: resolução e equipa", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.morador = await criarConta(morador, senha);
    ids.imovel = await criarImovelPronto(
      ids.dono,
      `Studio da resolução ${sufixo}`,
      { ativo: true },
    );
    ids.agora = await contrato(ids.imovel, new Date(Date.now() - 5 * DIA_MS));
    const aberta = new Date(Date.now() - 30 * H).toISOString();
    ids.a = await ordem({
      category: "hidraulica",
      description: textoA,
      opened_at: aberta,
    });
    ids.b = await ordem({
      category: "eletrica",
      description: textoB,
      status: "resolvido",
      opened_at: new Date(Date.now() - 4 * DIA_MS).toISOString(),
      first_response_at: new Date(Date.now() - 4 * DIA_MS + H).toISOString(),
      solucao_marcada_em: new Date(Date.now() - 3 * DIA_MS).toISOString(),
      resolved_at: new Date(Date.now() - 3 * DIA_MS).toISOString(),
    });
    ids.c = await ordem({
      category: "internet",
      description: textoC,
      opened_at: new Date(Date.now() - H).toISOString(),
    });
    const { data: ch, error } = await adm()
      .from("chamados")
      .insert({
        usuario_id: ids.morador,
        tipo: "manutencao",
        categoria: "hidraulica",
        prioridade: "p3",
        canal: "site",
        assunto: "Manutenção: chuveiro",
        contexto_tipo: "manutencao",
        contexto_id: ids.a,
        service_order_id: ids.a,
        prazo_primeira_resposta: aberta,
        prazo_resolucao: new Date(Date.now() + 3 * DIA_MS).toISOString(),
      })
      .select("id")
      .single();
    if (error) throw error;
    ids.chamado = ch.id as string;
  });

  test.afterAll(async () => {
    if (ids.agora) await adm().from("contratos").delete().eq("id", ids.agora);
    if (ids.morador)
      await adm().from("chamados").delete().eq("usuario_id", ids.morador);
    await apagarContas([ids.dono, ids.morador]);
  });

  test("1. a Central vê o mesmo chamado da estadia e a equipe fala com os dois lados", async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ storageState: authFile("admin") });
    const page = await ctx.newPage();
    await page.goto(`/admin/atendimento/${ids.chamado}`, {
      waitUntil: "domcontentloaded",
    });
    const painel = page.getByTestId("central-ordem-estadia");
    await expect(painel).toContainText(textoA, { timeout: 20_000 });
    await expect(
      painel.getByTestId("central-ordem-equipe-no-chamado"),
    ).toBeVisible();
    // Contato de fora não passa nem pela equipe.
    await painel
      .getByTestId("central-ordem-texto")
      .fill("Liguem para 34 99999-1234");
    await painel.getByTestId("central-ordem-enviar").click();
    await expect(painel.getByTestId("central-ordem-erro")).toContainText(
      "não são precisos nem permitidos",
    );
    await painel.getByTestId("central-ordem-texto").fill(falaDaEquipe);
    await painel.getByTestId("central-ordem-enviar").click();
    await expect(
      painel
        .getByTestId("central-ordem-mensagens")
        .locator('[data-autor="equipe"]'),
    ).toContainText(falaDaEquipe, { timeout: 15_000 });
    await ctx.close();
  });

  test("2. a moradora lê a equipe no chamado, com o aviso de que a equipe está nele", async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const page = await entrar(browser, morador.email, senha);
    await page.goto(`/dashboard/estadia/${ids.agora}/chamados`, {
      waitUntil: "domcontentloaded",
    });
    const cartao = page
      .getByTestId("ordem-manutencao")
      .filter({ hasText: textoA });
    await cartao.getByTestId("solicitacao-cartao").click({ timeout: 20_000 });
    await expect(cartao.getByTestId("ordem-equipe-no-chamado")).toContainText(
      "A equipe da Viva está neste chamado",
      { timeout: 15_000 },
    );
    const daEquipe = cartao
      .getByTestId("mensagens-ordem")
      .locator('[data-autor="equipe"]');
    await expect(daEquipe).toContainText(falaDaEquipe);
    await expect(daEquipe).toContainText("Equipe Viva");
    await page.close();
  });

  test("3. três dias depois do 'resolvido', a moradora ainda confirma ou reabre (janela de 7 dias)", async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const page = await entrar(browser, morador.email, senha);
    await page.goto(`/dashboard/estadia/${ids.agora}/chamados`, {
      waitUntil: "domcontentloaded",
    });
    const cartao = page
      .getByTestId("ordem-manutencao")
      .filter({ hasText: textoB });
    await cartao.getByTestId("solicitacao-cartao").click({ timeout: 20_000 });
    await expect(cartao.getByTestId("ordem-confirmar-solucao")).toBeVisible({
      timeout: 15_000,
    });
    await expect(cartao.getByTestId("ordem-reabrir")).toBeVisible();
    await cartao.getByTestId("ordem-confirmar-solucao").click();
    await expect(cartao.getByTestId("ordem-confirmar-solucao")).toHaveCount(0, {
      timeout: 15_000,
    });
    await page.close();
  });

  test("4. a moradora encerra o próprio chamado com motivo; o proprietário lê o motivo e não encerra", async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const page = await entrar(browser, morador.email, senha);
    await page.goto(`/dashboard/estadia/${ids.agora}/chamados`, {
      waitUntil: "domcontentloaded",
    });
    const cartao = page
      .getByTestId("ordem-manutencao")
      .filter({ hasText: textoC });
    await cartao.getByTestId("solicitacao-cartao").click({ timeout: 20_000 });
    await cartao.getByTestId("ordem-encerrar").click();
    await cartao.getByTestId("ordem-encerrar-confirmar").click();
    await expect(cartao.getByRole("alert")).toContainText(
      "Diga por que encerra o chamado.",
    );
    await cartao
      .getByTestId("ordem-encerrar-motivo")
      .fill("Voltou sozinha depois de reiniciar o roteador.");
    await cartao.getByTestId("ordem-encerrar-confirmar").click();
    await expect(cartao.getByTestId("status-ordem")).toHaveText("Encerrado", {
      timeout: 15_000,
    });
    await expect(cartao.getByTestId("ordem-encerrar")).toHaveCount(0);
    await page.close();

    const doDono = await entrar(browser, dono.email, senha);
    await doDono.goto(`/dashboard/estadia/${ids.agora}/chamados`, {
      waitUntil: "domcontentloaded",
    });
    const doLado = doDono
      .getByTestId("ordem-manutencao")
      .filter({ hasText: textoC });
    await expect(doLado.getByTestId("status-ordem")).toHaveText("Encerrado", {
      timeout: 20_000,
    });
    await doLado.getByTestId("solicitacao-cartao").click();
    await expect(doLado.getByTestId("mensagens-ordem")).toContainText(
      "Chamado encerrado por quem abriu. Motivo: Voltou sozinha",
    );
    await expect(doLado.getByTestId("ordem-encerrar")).toHaveCount(0);
    await doDono.close();
  });
});
