import { test, expect, type Browser, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, criarLead, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2605 — §79 (coordenador, 19/12): a conta de dois papéis é DONA no contrato A e MORADORA no contrato B, os dois
  assinados, a começar, com a entrada já paga e confirmada.
   1. Na inicial do Proprietário só aparece o cartão do contrato A, com as palavras da dona ("A próxima estadia",
      "Entrada recebida"), e nenhuma palavra do morador.
   2. Na inicial do Morador só aparece o cartão do contrato B, com as palavras do morador ("A sua estadia", "Entrada paga").
  Nasce vermelho na main: o cartão da dona dizia "Entrada paga". Capturas a 390 e 1280 em tests/laboratorio/saida.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const paulo = { email: `paulo.t2605.${sufixo}@lab.vivanomads.test`, nome: "Paulo Dois Papeis", role: "owner" as const };
const morador = { email: `morador.t2605.${sufixo}@lab.vivanomads.test`, nome: "Rita Moradora", role: "tenant" as const };
const outroDono = { email: `dono.t2605.${sufixo}@lab.vivanomads.test`, nome: "Hugo Dono", role: "owner" as const };
const ids: Record<string, string> = {};
const SAIDA = "tests/laboratorio/saida";
const dia = (n: number) => new Date(Date.now() - 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);
const SO_DO_MORADOR = /Entrada paga|A sua estadia/;

const modo = (preferred_mode: "tenant" | "owner", papel_ativo: "morador" | "proprietario") =>
  adm().from("profiles").update({ preferred_mode, papel_ativo, papel_ativo_escolhido_em: new Date().toISOString() }).eq("id", ids.paulo);

/** Contrato assinado pelas duas partes, a começar em `emDias`, com o 1º aluguel pago e confirmado pelo morador. */
async function contratoAChegar(donoId: string, moradorId: string, imovelId: string, emDias: number): Promise<{ contrato: string; lead: string }> {
  const lead = await criarLead(donoId, moradorId, imovelId, true);
  const agora = new Date().toISOString();
  const { data: c, error } = await adm()
    .from("contratos")
    .insert({
      lead_id: lead, property_id: imovelId, tenant_id: moradorId, owner_plan: "essential", faixa: "media_estadia",
      prazo_total_dias: 60, aluguel_mensal: 3200, tamanho_bloco_meses: 2, comissao_percent: 0.1, comissao_valor: 640,
      qtd_ocupantes: 1, capacidade_snapshot: 2, assinado_proprietario_em: agora, assinado_inquilino_em: agora,
    })
    .select("id")
    .single();
  if (error) throw error;
  const { data: b, error: eb } = await adm()
    .from("contrato_blocos")
    .insert({ contrato_id: c.id, numero_bloco: 1, inicio: dia(emDias), fim: dia(emDias + 59), meses: 2, valor: 6400, caucao: 0, status: "ativo" })
    .select("id")
    .single();
  if (eb) throw eb;
  const { error: ep } = await adm()
    .from("pagamentos_bloco")
    .insert({ bloco_id: b.id, contrato_id: c.id, tipo: "aluguel", valor: 3200, data_pagamento: dia(0), marcado_por: donoId, confirmado_pelo_inquilino: true, confirmado_em: agora });
  if (ep) throw ep;
  return { contrato: c.id as string, lead };
}

async function inicio(browser: Browser, w: 390 | 1280): Promise<Page> {
  const page = await entrar(browser, paulo.email, senha);
  await page.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
  await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  return page;
}

test.describe("T2605 — §79: na inicial de cada modo, só o cartão desse papel e com as palavras desse papel", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.paulo = await criarConta(paulo, senha);
    ids.morador = await criarConta(morador, senha);
    ids.outroDono = await criarConta(outroDono, senha);
    ids.imovelA = await criarImovelPronto(ids.paulo, `Casa do Paulo t2605 ${sufixo}`, { ativo: true, preco: 3200 });
    ids.imovelB = await criarImovelPronto(ids.outroDono, `Studio do Hugo t2605 ${sufixo}`, { ativo: true, preco: 3200 });
    const a = await contratoAChegar(ids.paulo, ids.morador, ids.imovelA, 12); // o Paulo é o dono
    const b = await contratoAChegar(ids.outroDono, ids.paulo, ids.imovelB, 20); // o Paulo é o morador
    Object.assign(ids, { contratoA: a.contrato, leadA: a.lead, contratoB: b.contrato, leadB: b.lead });
  });

  test.afterAll(async () => {
    for (const c of [ids.contratoA, ids.contratoB]) if (c) await adm().from("contratos").delete().eq("id", c);
    for (const l of [ids.leadA, ids.leadB]) if (l) await adm().from("leads").delete().eq("id", l);
    await apagarContas([ids.paulo, ids.morador, ids.outroDono]);
  });

  for (const w of [390, 1280] as const) {
    test(`Proprietário (${w}): só o contrato em que é dono, com as palavras do dono`, async ({ browser }) => {
      await modo("owner", "proprietario");
      const page = await inicio(browser, w);
      const cartao = page.getByTestId("inicio-estadia-a-chegar");
      await expect(cartao).toHaveCount(1);
      await expect(cartao).toHaveAttribute("data-contrato", ids.contratoA);
      await expect(page.getByTestId("a-chegar-titulo")).toHaveText("A próxima estadia começa em 12 dias");
      await expect(page.getByTestId("a-chegar-entrada")).toContainText("Entrada recebida");
      await expect(page.getByTestId("a-chegar-contrato")).toContainText("assinado pelas duas partes");
      await expect(cartao).not.toContainText(SO_DO_MORADOR);
      await expect(page.locator(`[data-contrato="${ids.contratoB}"]`)).toHaveCount(0);
      await cartao.screenshot({ path: `${SAIDA}/t2605-proprietario-${w}.png` });
      await page.context().close();
    });

    test(`Morador (${w}): só o contrato em que é morador, com as palavras do morador`, async ({ browser }) => {
      await modo("tenant", "morador");
      const page = await inicio(browser, w);
      const cartao = page.getByTestId("inicio-estadia-a-chegar");
      await expect(cartao).toHaveCount(1);
      await expect(cartao).toHaveAttribute("data-contrato", ids.contratoB);
      await expect(page.getByTestId("a-chegar-titulo")).toHaveText("A sua estadia começa em 20 dias");
      await expect(page.getByTestId("a-chegar-entrada")).toContainText("Entrada paga");
      await expect(cartao).not.toContainText(/Entrada recebida|A próxima estadia/);
      await expect(page.locator(`[data-testid="inicio-estadia-a-chegar"][data-contrato="${ids.contratoA}"]`)).toHaveCount(0);
      await cartao.screenshot({ path: `${SAIDA}/t2605-morador-${w}.png` });
      await page.context().close();
    });
  }
});
