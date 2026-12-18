import { test, expect, type Browser, type Page } from "@playwright/test";
import { conversationId } from "../../../src/lib/messages/conversation-id";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, criarLead, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2440 — Mensagens, fatia 1 (mockups aprovados pelo Daniel, 12/12: mensagens-sequencia-completa-celular.html, telas 5,
  6, 12 e 13; -desktop.html): os cartões dentro da conversa, a 390 e 1280 px, dos dois lados.
  1. a moradora vê o pedido fixo no topo ("O seu pedido", período, pessoas e o motivo partilhado);
  2. a contraproposta dela DENTRO do cartão da proposta: "a sua oferta", o "Era" da 1ª versão, um cartão só e
     "Ver a proposta" para a página da proposta; a vez é do dono;
  3. o dono vê o mesmo cartão como "oferta de …" com a vez dele;
  4. a ficha "Sobre esta conversa" é a mesma para os dois lados (passos), sem o campo de escrever, e volta à conversa;
  5. sem motivo partilhado, o pedido não mostra motivo;
  8. (Pista 3, T5) a recusa do servidor ao retirar aparece no cartão (conversa-retirar-erro) e nada é retirado;
  7. (Pista 3, K1) trocar da conversa A para a B nunca mostra os cartões de A em B, nem enquanto a resposta de B
     não chega (a leitura de B é atrasada de propósito);
  6. "Retirar a contraproposta" (tela 12; decisão do Gerente sobre o #4602): só no cartão de quem a fez; retirar volta a
     proposta à 1ª versão (status, rodada e cartão) aos dois lados, tira o cartão da contraproposta do fio e não cria
     aviso nenhum (o sino não mexe).
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.f1.${sufixo}@lab.vivanomads.test`, nome: "Paulo Cartoes", role: "owner" as const };
const mor = { email: `mor.f1.${sufixo}@lab.vivanomads.test`, nome: "Marina Cartoes", role: "tenant" as const };
const ids: { dono?: string; mor?: string; imovel?: string; imovelB?: string; lead?: string; proposta?: string } = {};
const TITULO = `Casa dos cartoes ${sufixo}`;
/** A 2ª conversa (outro anúncio do mesmo dono, só com mensagem: sem pedido nem proposta). */
const TITULO_B = `Studio sem pedido ${sufixo}`;

/** Todos os avisos (sino) e e-mails de teste das duas contas: retirar não pode criar nenhum. */
async function avisosDasPartes(): Promise<number> {
  const quem = [ids.dono ?? "", ids.mor ?? ""];
  const [{ count: a }, { count: e }] = await Promise.all([
    adm().from("avisos").select("id", { count: "exact", head: true }).in("usuario_id", quem),
    adm().from("emails_teste").select("id", { count: "exact", head: true }).in("usuario_id", quem),
  ]);
  return (a ?? 0) + (e ?? 0);
}

function emDias(d: number): string {
  return new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);
}

async function abrirConversa(browser: Browser, email: string, largura: number): Promise<Page> {
  const page = await entrar(browser, email, senha);
  await page.setViewportSize({ width: largura, height: 900 });
  await page.goto("/dashboard/mensagens", { waitUntil: "domcontentloaded" });
  await page.getByTestId("mensagens-conversa").filter({ hasText: TITULO }).first().click({ timeout: 25_000 });
  return page;
}

test.describe("T2440 — Mensagens, fatia 1: os cartões dentro da conversa", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.mor = await criarConta(mor, senha);
    ids.imovel = await criarImovelPronto(ids.dono, TITULO, { ativo: true, preco: 3200 });
    ids.lead = await criarLead(ids.dono, ids.mor, ids.imovel);
    await adm()
      .from("leads")
      .update({ inicio_desejado: emDias(10), fim_desejado: emDias(130), qtd_ocupantes: 2, motivo_estadia: "relocacao_corporativa" })
      .eq("id", ids.lead);
    const { data: numero } = await adm().rpc("next_document_number", { p_type: "orcamento", p_year: new Date().getFullYear() });
    const { data: p, error } = await adm()
      .from("propostas")
      .insert({ numero, lead_id: ids.lead, property_id: ids.imovel, owner_id: ids.dono, tenant_id: ids.mor, status: "contraproposta", versao_atual: 2, validade_dias: 7, valida_ate: `${emDias(7)}T23:00:00Z`, visto_em: new Date().toISOString() })
      .select("id")
      .single();
    if (error) throw error;
    ids.proposta = p.id as string;
    await adm().from("proposta_versoes").insert([
      { proposta_id: p.id, versao: 1, autor: "owner", valor_base: 3200, valor_mensal: 3200, meses: 4, dias: 120, data_entrada: emDias(10), total_mensal: 3200, total_contrato: 12800 },
      { proposta_id: p.id, versao: 2, autor: "tenant", valor_base: 3000, valor_mensal: 3000, meses: 6, dias: 180, data_entrada: emDias(10), total_mensal: 3000, total_contrato: 18000 },
    ]);
    const conversa = conversationId(ids.mor, ids.dono, ids.imovel);
    ids.imovelB = await criarImovelPronto(ids.dono, TITULO_B, { ativo: true, preco: 2500 });
    await adm().from("messages").insert({ conversation_id: conversationId(ids.mor, ids.dono, ids.imovelB), sender_id: ids.dono, receiver_id: ids.mor, property_id: ids.imovelB, body: "Olá! O studio continua livre." });
    // Os cartões que o servidor grava (o mesmo texto do envio) e uma mensagem escrita à mão no meio.
    await adm().from("messages").insert([
      { conversation_id: conversa, sender_id: ids.dono, receiver_id: ids.mor, property_id: ids.imovel, body: `Proposta ${numero} enviada.`, proposta_id: p.id },
      { conversation_id: conversa, sender_id: ids.mor, receiver_id: ids.dono, property_id: ids.imovel, body: "Fiz a contraproposta no cartão." },
      { conversation_id: conversa, sender_id: ids.mor, receiver_id: ids.dono, property_id: ids.imovel, body: `Contraproposta ${numero} (versão 2). Total do contrato: R$ 18.000,00.`, proposta_id: p.id },
    ]);
  });

  test.afterAll(async () => {
    await adm().from("messages").delete().in("property_id", [ids.imovel ?? "", ids.imovelB ?? ""]);
    await adm().from("proposta_versoes").delete().eq("proposta_id", ids.proposta ?? "");
    await adm().from("propostas").delete().eq("id", ids.proposta ?? "");
    await adm().from("leads").delete().eq("id", ids.lead ?? "");
    await apagarContas([ids.dono, ids.mor]);
  });

  for (const largura of [390, 1280] as const) {
    test(`${largura} px — a moradora: o pedido fixo, a contraproposta dentro do cartão e a ficha`, async ({ browser }) => {
      const page = await abrirConversa(browser, mor.email, largura);
      const pedido = page.getByTestId("conversa-pedido");
      await expect(pedido).toBeVisible({ timeout: 20_000 });
      await expect(pedido).toContainText("O seu pedido");
      await expect(page.getByTestId("conversa-pedido-periodo")).toContainText("· 4 meses");
      await expect(pedido).toContainText("2 pessoas");
      await expect(page.getByTestId("conversa-pedido-motivo")).toHaveText("Motivo partilhado: Relocação corporativa");

      const cartao = page.getByTestId("conversa-cartao-proposta");
      await expect(cartao).toHaveCount(1);
      await expect(page.getByTestId("conversa-cartao-proposta-rotulo")).toHaveText("Contraproposta · a sua oferta");
      await expect(cartao.locator('[data-linha="Total por mês"]')).toContainText("R$ 3.000");
      await expect(cartao.locator('[data-linha="Era"]')).toContainText("R$ 3.200 por 4 meses");
      await expect(cartao.locator('[data-linha="Período"]')).toContainText("· 6 meses");
      await expect(cartao).toHaveAttribute("data-contraproposta", "1");
      await expect(cartao).not.toHaveAttribute("data-minha-vez", "1");
      // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
      await expect(page.getByTestId("conversa-cartao-proposta-nota")).toContainText("Aguardando a resposta de");
      await expect(cartao.getByTestId("cartao-proposta")).toHaveAttribute("href", `/dashboard/propostas/${ids.proposta}`);
      await page.screenshot({ path: `tests/laboratorio/saida/t2440-moradora-${largura}.png`, fullPage: false });

      await page.getByTestId("conversa-sobre").click();
      const ficha = page.getByTestId("conversa-ficha");
      await expect(ficha).toBeVisible();
      await expect(ficha.locator('[data-passo="Pedido"]')).toContainText("Enviado em");
      await expect(ficha.locator('[data-passo="Proposta"]')).toContainText("Em negociação");
      await expect(ficha.locator('[data-passo="Contrato"]')).toContainText("Ainda não");
      await expect(page.getByTestId("conversa-ficha-combinado")).toContainText("rodada 2");
      await expect(page.getByTestId("mensagem-campo")).toBeHidden();
      await page.screenshot({ path: `tests/laboratorio/saida/t2440-ficha-${largura}.png`, fullPage: false });
      await page.getByTestId("conversa-ficha-voltar").click();
      await expect(ficha).toHaveCount(0);
      await expect(page.getByTestId("mensagem-campo")).toBeVisible();
      await page.context().close();
    });

    test(`${largura} px — o dono: o mesmo cartão com a vez dele e a mesma ficha`, async ({ browser }) => {
      const page = await abrirConversa(browser, dono.email, largura);
      await expect(page.getByTestId("conversa-pedido")).toContainText("O pedido", { timeout: 20_000 });
      const cartao = page.getByTestId("conversa-cartao-proposta");
      await expect(page.getByTestId("conversa-cartao-proposta-rotulo")).toContainText("Contraproposta · oferta de ");
      await expect(cartao).toHaveAttribute("data-minha-vez", "1");
      // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
      await expect(page.getByTestId("conversa-cartao-proposta-nota")).toHaveText("Aguardando a sua resposta.");
      // Retirar é só de quem fez a contraproposta.
      await expect(page.getByTestId("conversa-retirar-contraproposta")).toHaveCount(0);
      await page.getByTestId("conversa-sobre").click();
      await expect(page.getByTestId("conversa-ficha").locator('[data-passo="Proposta"]')).toContainText("Em negociação");
      await expect(page.getByTestId("conversa-ficha-imovel")).toContainText("O seu anúncio");
      await page.context().close();
    });
  }

  test("1280 px — trocar da conversa A para a B nunca mostra os cartões de A em B (Pista 3, K1)", async ({ browser }) => {
    const page = await abrirConversa(browser, mor.email, 1280);
    await expect(page.getByTestId("conversa-pedido-motivo")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("conversa-cartao-proposta")).toHaveCount(1);
    // A leitura dos cartões de B (ação do servidor = POST na própria página) demora 4 s: a janela em que os de A vazariam.
    await page.route("**/dashboard/mensagens**", async (rota) => {
      if (rota.request().method() === "POST") await new Promise((r) => setTimeout(r, 4_000));
      await rota.continue().catch(() => {});
    });
    await page.getByTestId("mensagens-conversa").filter({ hasText: TITULO_B }).first().click();
    await expect(page.locator("section").getByText("Olá! O studio continua livre.")).toBeVisible({ timeout: 10_000 });
    // Ainda dentro da janela: nada de A (pedido, motivo, proposta) na conversa B.
    expect(await page.getByTestId("conversa-pedido").count()).toBe(0);
    expect(await page.getByTestId("conversa-pedido-motivo").count()).toBe(0);
    expect(await page.getByTestId("conversa-cartao-proposta").count()).toBe(0);
    await page.screenshot({ path: "tests/laboratorio/saida/t2440-troca-de-conversa-1280.png", fullPage: false });
    // E depois da resposta de B (sem pedido nem proposta), continua sem nada.
    await page.waitForTimeout(5_000);
    await expect(page.getByTestId("conversa-pedido")).toHaveCount(0);
    await expect(page.getByTestId("conversa-cartao-proposta")).toHaveCount(0);
    await page.context().close();
  });

  test("sem motivo partilhado, o pedido não mostra motivo", async ({ browser }) => {
    await adm().from("leads").update({ motivo_estadia: null }).eq("id", ids.lead ?? "");
    const page = await abrirConversa(browser, mor.email, 390);
    await expect(page.getByTestId("conversa-pedido")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("conversa-pedido-motivo")).toHaveCount(0);
    await page.context().close();
  });

  test("390 px — a recusa do servidor ao retirar aparece no cartão (Pista 3, T5)", async ({ browser }) => {
    const page = await abrirConversa(browser, mor.email, 390);
    const retirar = page.getByTestId("conversa-retirar-contraproposta");
    await expect(retirar).toBeVisible({ timeout: 20_000 });
    // Com a página aberta, o dono responde (aceita) no outro lado: a retirada já não cabe e o servidor recusa.
    await adm().from("propostas").update({ status: "aceita" }).eq("id", ids.proposta ?? "");
    try {
      await retirar.click();
      await expect(page.getByTestId("conversa-retirar-erro")).toHaveText("Só dá para retirar a sua contraproposta enquanto a outra parte não respondeu.", { timeout: 20_000 });
      await page.screenshot({ path: "tests/laboratorio/saida/t2440-retirar-recusado-390.png", fullPage: false });
      // Nada foi retirado: as duas versões continuam.
      const { data: vs } = await adm().from("proposta_versoes").select("versao").eq("proposta_id", ids.proposta ?? "").order("versao");
      expect((vs ?? []).map((v) => v.versao)).toEqual([1, 2]);
    } finally {
      await adm().from("propostas").update({ status: "contraproposta" }).eq("id", ids.proposta ?? "");
      await page.context().close();
    }
  });

  test("390 px — a moradora retira a contraproposta: volta a 1ª versão aos dois lados, sem aviso nenhum", async ({ browser }) => {
    const avisosAntes = await avisosDasPartes();
    const page = await abrirConversa(browser, mor.email, 390);
    const retirar = page.getByTestId("conversa-retirar-contraproposta");
    await expect(retirar).toHaveText("Retirar a contraproposta", { timeout: 20_000 });
    await page.screenshot({ path: "tests/laboratorio/saida/t2440-retirar-antes-390.png", fullPage: false });
    await retirar.click();
    // O cartão volta à proposta do dono: sem "Era", sem o botão, a vez dela.
    await expect(page.getByTestId("conversa-cartao-proposta-rotulo")).toHaveText(/^Proposta · /, { timeout: 20_000 });
    const cartao = page.getByTestId("conversa-cartao-proposta");
    await expect(cartao).toHaveCount(1);
    await expect(cartao.locator('[data-linha="Era"]')).toHaveCount(0);
    await expect(cartao.locator('[data-linha="Total por mês"]')).toContainText("R$ 3.200");
    await expect(cartao).toHaveAttribute("data-minha-vez", "1");
    await expect(page.getByTestId("conversa-retirar-contraproposta")).toHaveCount(0);
    await expect(page.locator("section").getByText(/\(versão 2\)/)).toHaveCount(0);
    await expect(page.locator("section").getByText("Fiz a contraproposta no cartão.")).toBeVisible();
    await page.screenshot({ path: "tests/laboratorio/saida/t2440-retirar-depois-390.png", fullPage: false });
    await page.context().close();

    // No banco: a 1ª versão é a vigente, "vista", e a versão 2 e o cartão dela saíram.
    const { data: p } = await adm().from("propostas").select("status, versao_atual").eq("id", ids.proposta ?? "").single();
    expect(p).toEqual({ status: "vista", versao_atual: 1 });
    const { data: vs } = await adm().from("proposta_versoes").select("versao").eq("proposta_id", ids.proposta ?? "");
    expect((vs ?? []).map((v) => v.versao)).toEqual([1]);
    const { count: cartoesV2 } = await adm().from("messages").select("id", { count: "exact", head: true }).eq("proposta_id", ids.proposta ?? "").like("body", "Contraproposta %");
    expect(cartoesV2).toBe(0);

    // O dono vê o mesmo estado: a proposta dele, à espera da moradora.
    const dono1 = await abrirConversa(browser, dono.email, 390);
    await expect(dono1.getByTestId("conversa-cartao-proposta-rotulo")).toHaveText(/^Proposta · /, { timeout: 20_000 });
    // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
    await expect(dono1.getByTestId("conversa-cartao-proposta-nota")).toContainText("Aguardando a resposta de");
    await dono1.context().close();

    // O sino não mexe: nenhum aviso nem e-mail novo para as duas partes.
    await new Promise((r) => setTimeout(r, 3_000));
    expect(await avisosDasPartes()).toBe(avisosAntes);
  });
});
