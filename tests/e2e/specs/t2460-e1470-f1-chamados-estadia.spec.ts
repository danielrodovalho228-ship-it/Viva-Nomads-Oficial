import { test, expect } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";
import { diaBRT } from "../../../src/lib/datas-brasilia";

/**
 * T2460 — E1470 F1: os chamados da estadia, abertura e leitura (mockups chamados-estadia-celular/desktop, aprovados
 * pelo Daniel em 12/12/2026). Contas NOVAS: dono com imóvel publicado; morador com uma estadia A DECORRER (entrou
 * ontem) e outra que ainda não começou.
 *  1. A Estadia a decorrer tem a porta dos chamados; o formulário começa pelo aviso de emergência, tem as 7 categorias,
 *     as 2 urgências com o prazo dito, quem paga, recusa contato de fora e abre com foto: número VN-…, estado Aberto.
 *  2. O proprietário vê o mesmo chamado (número, foto) e conversa dentro dele.
 *  3. Antes da entrada não há chamados: sem porta na Estadia e o formulário fechado com o texto das Mensagens.
 */
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.cham.${sufixo}@lab.vivanomads.test`, nome: "Otávio Chamados", role: "owner" as const };
const morador = { email: `mor.cham.${sufixo}@lab.vivanomads.test`, nome: "Iara Chamados", role: "tenant" as const };
const ids: { dono?: string; morador?: string; imovel?: string; imovel2?: string; agora?: string; depois?: string } = {};
const descricao = `A torneira da cozinha pinga sem parar (${sufixo}).`;
// PNG 1×1 válido (os primeiros bytes decidem o tipo no servidor).
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
// O dia em Brasília (a fase da estadia conta-se em Brasília): o dia UTC, das 21h à meia-noite, já é amanhã, e a estadia
// "de ontem" passava a "Entrada hoje", sem a porta dos chamados.
const dia = (d: Date) => diaBRT(d)!;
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
    .insert({ contrato_id: data.id, numero_bloco: 1, inicio: dia(inicio), fim: dia(fim), meses: 2, valor: 6400, caucao: 3200, status: "ativo" })
    .select("id")
    .single();
  if (eB) throw eB;
  const { error: eP } = await adm().from("pagamentos_bloco").insert({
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

test.describe("T2460 — E1470 F1: chamados da estadia", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.morador = await criarConta(morador, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Studio dos chamados ${sufixo}`, { ativo: true });
    ids.imovel2 = await criarImovelPronto(ids.dono, `Apto da próxima estadia ${sufixo}`, { ativo: true });
    ids.agora = await contrato(ids.imovel, new Date(Date.now() - DIA_MS));
    ids.depois = await contrato(ids.imovel2, new Date(Date.now() + 10 * DIA_MS));
  });

  test.afterAll(async () => {
    for (const c of [ids.agora, ids.depois]) if (c) await adm().from("contratos").delete().eq("id", c);
    if (ids.morador) await adm().from("chamados").delete().eq("usuario_id", ids.morador);
    await apagarContas([ids.dono, ids.morador]);
  });

  test("1. o morador abre o chamado pela porta da Estadia: emergência antes, regras na tela, número e foto", async ({ browser }) => {
    test.setTimeout(120_000);
    const page = await entrar(browser, morador.email, senha);
    await page.goto(`/dashboard/estadia/${ids.agora}`, { waitUntil: "domcontentloaded" });
    const porta = page.getByTestId("estadia-chamados");
    await expect(porta).toBeVisible({ timeout: 20_000 });
    await porta.getByTestId("estadia-abrir-chamado").click();
    const form = page.getByTestId("form-chamado");
    await expect(form).toBeVisible({ timeout: 20_000 });
    // Emergência não é chamado: o aviso vem ANTES do formulário.
    const aviso = form.getByTestId("chamado-aviso-emergencia");
    await expect(aviso).toContainText("Emergência não é chamado");
    await expect(aviso).toContainText("190");
    const caixa = async (id: string) => (await form.getByTestId(id).boundingBox())!.y;
    expect(await caixa("chamado-aviso-emergencia")).toBeLessThan(await caixa("chamado-categorias"));
    await expect(form.getByTestId("chamado-categorias").locator("label")).toHaveText([
      "Água e encanamento",
      "Luz e elétrica",
      "Eletrodomésticos",
      "Chaves e acesso",
      "Limpeza",
      "Internet",
      "Outro",
    ]);
    await expect(form.getByTestId("chamado-urgencia-normal")).toContainText("Primeira resposta em até 24 horas.");
    await expect(form.getByTestId("chamado-urgencia-urgente")).toContainText("Primeira resposta em até 4 horas.");
    await expect(form.getByTestId("chamado-quem-paga")).toContainText("Nada se cobra dentro do chamado.");

    await form.getByTestId("chamado-categoria-hidraulica").click();
    await form.getByTestId("chamado-urgencia-normal").click();
    // Contato de fora: recusado na tela (e no servidor).
    await form.getByTestId("chamado-descricao").fill("Liga para 34 99999-1234 que eu explico");
    await form.getByTestId("chamado-enviar").click();
    await expect(form.getByTestId("chamado-erro-descricao")).toContainText("não são precisos nem permitidos");

    await form.getByTestId("chamado-descricao").fill(descricao);
    await form.getByTestId("chamado-fotos-entrada").setInputFiles({ name: "torneira.png", mimeType: "image/png", buffer: PNG });
    await expect(form.getByTestId("chamado-previas").locator("img")).toHaveCount(1);
    await form.getByTestId("chamado-enviar").click();
    const pronto = page.getByTestId("chamado-aberto");
    await expect(pronto).toBeVisible({ timeout: 30_000 });
    await expect(pronto.getByTestId("chamado-numero")).toHaveText(/^Chamado VN-\d{6,}$/);
    await expect(pronto.getByTestId("chamado-fotos-falharam")).toHaveCount(0);

    await pronto.getByTestId("chamado-ver-meus").click();
    const cartao = page.getByTestId("ordem-manutencao").filter({ hasText: descricao });
    await expect(cartao).toBeVisible({ timeout: 20_000 });
    await expect(cartao.getByTestId("ordem-numero")).toHaveText(/^Chamado VN-\d{6,}$/);
    await expect(cartao.getByTestId("status-ordem")).toHaveText("Aberto");
    await expect(cartao).toContainText("Água e encanamento");
    await cartao.getByTestId("solicitacao-cartao").click();
    await expect(cartao.getByTestId("ordem-fotos").locator("img")).toHaveCount(1);
    await page.close();
  });

  test("2. o proprietário vê o mesmo chamado (número e foto) e conversa dentro dele", async ({ browser }) => {
    test.setTimeout(90_000);
    const page = await entrar(browser, dono.email, senha);
    await page.goto(`/dashboard/estadia/${ids.agora}/chamados`, { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("pagina-chamados")).toHaveAttribute("data-papel", "proprietario", { timeout: 20_000 });
    await expect(page.getByTestId("chamados-abrir")).toHaveCount(0);
    const cartao = page.getByTestId("ordem-manutencao").filter({ hasText: descricao });
    await expect(cartao.getByTestId("ordem-numero")).toHaveText(/^Chamado VN-\d{6,}$/);
    await cartao.getByTestId("solicitacao-cartao").click();
    const foto = cartao.getByTestId("ordem-fotos").locator("img");
    await expect(foto).toHaveCount(1);
    await expect.poll(async () => foto.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), { timeout: 20_000 }).toBe(true);
    await expect(cartao.getByTestId("ordem-sem-contatos")).toContainText("não são precisos nem permitidos");
    await cartao.getByRole("textbox").fill(`Passo aí amanhã de manhã (${sufixo}).`);
    await cartao.getByRole("button", { name: "Enviar mensagem" }).click();
    await expect(cartao.getByTestId("mensagens-ordem")).toContainText(`Passo aí amanhã de manhã (${sufixo}).`, { timeout: 15_000 });
    await page.close();
  });

  test("3. antes da entrada não há chamados: sem porta e o formulário fechado com o texto das Mensagens", async ({ browser }) => {
    test.setTimeout(60_000);
    const page = await entrar(browser, morador.email, senha);
    await page.goto(`/dashboard/estadia/${ids.depois}`, { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("estadia-instrucoes")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("estadia-chamados")).toHaveCount(0);
    await page.goto(`/dashboard/estadia/${ids.depois}/chamados/novo`, { waitUntil: "domcontentloaded" });
    const fechada = page.getByTestId("chamado-porta-fechada");
    await expect(fechada).toContainText("Antes da entrada não há chamados", { timeout: 20_000 });
    await expect(fechada).toContainText("48 horas da entrada");
    await expect(page.getByTestId("form-chamado")).toHaveCount(0);
    await page.close();
  });
});
