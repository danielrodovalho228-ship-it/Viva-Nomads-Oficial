import { test, expect, type Page } from "@playwright/test";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, criarLead, entrar, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2470 — E1458 · A (mockup 56539943): o pagamento com Pix do morador, as 5 telas no laboratório (Pix SIMULADO, com a
  chave PIX_MORADOR_ATIVO=on no servidor do laboratório). Contrato de 2 meses a R$ 4.100 + preparo de R$ 250:
   1. A1 → A2: "vence agora R$ 8.450", Pix marcado; o código com o relógio (29/30 min), o QR e o copia-e-cola;
      copiar → ao voltar à tela, A3 "À espera"; o banco avisa "pago" → a tela muda SOZINHA para A4, com o recibo;
   2. o código expira → A5 "Nada foi cobrado" → "Gerar um código novo" volta a A2;
   3. o proprietário do mesmo contrato não abre a tela (404).
  A 390 e a 1280 px, sem estouro horizontal; capturas de cada tela para a conferência com o mockup.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2470.${sufixo}@lab.vivanomads.test`, nome: "Paulo Pix", role: "owner" as const };
const morador = { email: `mor.t2470.${sufixo}@lab.vivanomads.test`, nome: "Marina Pix", role: "tenant" as const };
const ids: { dono?: string; morador?: string; imovel?: string; lead?: string; contrato?: string } = {};
const dia = (n: number) => new Date(Date.now() - 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);
const CAPTURAS = process.env.CAPTURAS_E1458;

async function semEstouro(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}
async function capturar(p: Page, nome: string, w: number) {
  if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/${nome}-${w}.png`, fullPage: true, animations: "disabled" });
}
const evento = async (p: Page, contrato: string, e: "pago" | "expirado" | "aguardando") => {
  const r = await p.request.get(`/api/lab/pix?contrato=${contrato}&evento=${e}`);
  expect(r.status(), `lab pix ${e}`).toBe(200);
};

/**
 * Um contrato assinado de 2 meses a R$ 4.100 (bloco 1: R$ 8.200, caução R$ 4.100). Cada fluxo pago usa o seu, em
 * períodos que não se sobrepõem (o banco recusa dois contratos do mesmo imóvel no mesmo período).
 */
const extras: string[] = [];
let periodos = 0;
async function novoContrato(): Promise<string> {
  const ini = 10 + 70 * periodos++;
  const agora = new Date().toISOString();
  const { data: c, error } = await adm()
    .from("contratos")
    .insert({ lead_id: ids.lead, property_id: ids.imovel, tenant_id: ids.morador, owner_plan: "essential", faixa: "media_estadia", prazo_total_dias: 60, aluguel_mensal: 4100, tamanho_bloco_meses: 2, comissao_percent: 0.1, comissao_valor: 820, qtd_ocupantes: 1, capacidade_snapshot: 2, assinado_proprietario_em: agora, assinado_inquilino_em: agora })
    .select("id")
    .single();
  if (error) throw error;
  const id = c.id as string;
  const { error: eb } = await adm().from("contrato_blocos").insert({ contrato_id: id, numero_bloco: 1, inicio: dia(ini), fim: dia(ini + 59), meses: 2, valor: 8200, caucao: 4100, status: "ativo" });
  if (eb) throw eb;
  return id;
}

test.describe("T2470 — E1458: o Pix do morador @E1458 @chave-build", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.skip(process.env.PIX_MORADOR_ATIVO !== "on", "Só no job do laboratório com as chaves ligadas (PIX_MORADOR_ATIVO).");
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.morador = await criarConta(morador, senha);
    ids.imovel = await criarImovelPronto(ids.dono, `Apartamento T2470 ${sufixo}`, { ativo: true, preco: 4100 });
    await adm().from("properties").update({ prep_fee: 250 }).eq("id", ids.imovel);
    ids.lead = await criarLead(ids.dono, ids.morador, ids.imovel, true);
    ids.contrato = await novoContrato();
  });
  test.afterAll(async () => {
    for (const c of [ids.contrato, ...extras]) if (c) await adm().from("contratos").delete().eq("id", c);
    if (ids.lead) await adm().from("leads").delete().eq("id", ids.lead);
    await apagarContas([ids.dono, ids.morador]);
  });

  for (const w of [390, 1280] as const) {
    test(`1. a ${w} px: escolher, o código, a espera e o confirmado que chega sozinho`, async ({ browser }) => {
      // Cada largura paga o seu contrato: um contrato já pago abre direto no confirmado.
      const contrato = w === 390 ? (ids.contrato as string) : await novoContrato();
      if (contrato !== ids.contrato) extras.push(contrato);
      const p = await entrar(browser, morador.email, senha);
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
      const url = `/dashboard/estadia/${contrato}/pagar`;
      await p.goto(url, { waitUntil: "domcontentloaded" });

      // A1
      const a1 = p.getByTestId("pix-escolher");
      await expect(a1).toBeVisible({ timeout: 30_000 });
      await expect(a1.getByRole("heading", { level: 1 })).toHaveText("Como quer pagar?");
      await expect(p.getByTestId("pix-contexto")).toHaveText(/^Contrato VN-CT-[0-9A-F]{8} · vence agora R\$ 8\.450$/);
      await expect(p.getByTestId("pix-forma-pix")).toHaveAttribute("aria-checked", "true");
      await expect(a1).toContainText("O pagamento é feito dentro da Viva. Nunca pague por fora.");
      await semEstouro(p);
      await capturar(p, "a1-escolher", w);

      // A2
      await p.getByTestId("pix-continuar").click();
      await expect(p.getByTestId("pix-codigo")).toBeVisible({ timeout: 20_000 });
      await expect(p.getByTestId("pix-relogio")).toHaveText(/^(29:[0-5]\d|30:00)$/);
      await expect(p.getByTestId("pix-qr")).toBeVisible();
      await expect(p.getByTestId("pix-copia-e-cola")).toHaveText(/^00020126br\.gov\.bcb\.pix\.simulado\.vivanomads\.845000$/);
      await semEstouro(p);
      await capturar(p, "a2-codigo", w);
      const antes = await p.getByTestId("pix-relogio").textContent();
      await expect(p.getByTestId("pix-relogio")).not.toHaveText(antes ?? "", { timeout: 5_000 });

      // A3: copiou, saiu e voltou → à espera.
      await p.getByTestId("pix-copiar").click();
      await expect(p.getByTestId("pix-copiado")).toHaveText("Código copiado");
      await p.goto(url, { waitUntil: "domcontentloaded" });
      const a3 = p.getByTestId("pix-espera");
      await expect(a3).toBeVisible({ timeout: 30_000 });
      await expect(p.getByTestId("pix-contexto")).toHaveText(/^Pix de R\$ 8\.450 · contrato VN-CT-[0-9A-F]{8}$/);
      await expect(p.getByTestId("pix-voltar-contrato")).toHaveAttribute("href", `/dashboard/estadia/${contrato}/contrato`);
      await semEstouro(p);
      await capturar(p, "a3-espera", w);

      // A4: o banco confirma e a tela muda sozinha.
      await evento(p, contrato, "pago");
      const a4 = p.getByTestId("pix-confirmado");
      await expect(a4).toBeVisible({ timeout: 15_000 });
      await expect(p.getByTestId("pix-contexto")).toHaveText(/^Pix recebido · \d{2}\/\d{2}, às \d{2}:\d{2}$/);
      await expect(p.getByTestId("pix-linha-meses")).toHaveText("Primeiros 2 mesesR$ 8.200");
      await expect(p.getByTestId("pix-linha-preparo")).toHaveText("Limpeza de preparoR$ 250");
      await expect(p.getByTestId("pix-linha-total")).toHaveText("TotalR$ 8.450");
      // Asserção alterada (ronda do Gerente, 14/12): a caução diz a frase regulada (CAUCAO_FRASE), nunca "guardada na Viva".
      await expect(p.getByTestId("pix-documento")).toContainText("paga direto ao proprietário — a Viva não recebe nem segura esse dinheiro.");
      await expect(p.getByTestId("pix-documento")).not.toContainText("guardada na Viva");
      await expect(p.getByTestId("pix-instrucoes")).toHaveAttribute("href", `/dashboard/estadia/${contrato}`);
      await semEstouro(p);
      await capturar(p, "a4-confirmado", w);
      await p.context().close();
    });
  }

  test("2. o código expira: nada cobrado, e um código novo volta ao Pix", async ({ browser }) => {
    // O pagamento do teste 1 fica registado; este teste começa com um contrato limpo.
    const contrato2 = await novoContrato();
    try {
      for (const w of [390, 1280] as const) {
        const p = await entrar(browser, morador.email, senha);
        await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
        await p.goto(`/dashboard/estadia/${contrato2}/pagar`, { waitUntil: "domcontentloaded" });
        // A1 ou já o código (a 2.ª largura reaproveita o mesmo contrato): pede um código novo se for preciso.
        // Cura da corrida (Pista 3, veredito @ 098f65a7c4): isVisible não espera — com a tela ainda a pintar, saltava o A1 e
        // ficava à espera de um código que nunca vinha. Espera A1 OU o código; só então decide.
        const escolher = p.getByTestId("pix-escolher");
        await expect(escolher.or(p.getByTestId("pix-codigo"))).toBeVisible({ timeout: 20_000 });
        if (await escolher.isVisible()) await p.getByTestId("pix-continuar").click();
        await expect(p.getByTestId("pix-codigo")).toBeVisible({ timeout: 20_000 });
        const r = await p.request.get(`/api/lab/pix?contrato=${contrato2}&evento=expirado`);
        expect(r.status()).toBe(200);
        const a5 = p.getByTestId("pix-expirado");
        await expect(a5).toBeVisible({ timeout: 15_000 });
        await expect(a5.getByRole("heading", { level: 1 })).toHaveText("O código expirou");
        await expect(a5).toContainText("Nada foi cobrado");
        await expect(a5).toContainText("O contrato continua à sua espera, sem multa e sem perder a casa.");
        await expect(a5).toContainText("Se pagou mesmo assim e o valor saiu da conta, ele volta sozinho pelo banco.");
        await semEstouro(p);
        await capturar(p, "a5-expirado", w);
        await p.getByTestId("pix-gerar-novo").click();
        await expect(p.getByTestId("pix-codigo")).toBeVisible({ timeout: 20_000 });
        await expect(p.getByTestId("pix-relogio")).toHaveText(/^(29:[0-5]\d|30:00)$/);
        await p.context().close();
      }
    } finally {
      await adm().from("contratos").delete().eq("id", contrato2);
    }
  });

  test("3. o proprietário do contrato não abre a tela do Pix do morador", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    // O painel transmite a página aos poucos: o notFound() chega com o código 200 já enviado; vale a tela de "não encontrada".
    await p.goto(`/dashboard/estadia/${ids.contrato}/pagar`, { waitUntil: "domcontentloaded" });
    await expect(p.getByRole("heading", { level: 1, name: "Página não encontrada" })).toBeVisible({ timeout: 20_000 });
    await expect(p.getByTestId("pix-escolher")).toHaveCount(0);
    await p.context().close();
  });

  test("4. a entrada: na estadia à espera do 1º pagamento, o morador chega ao Pix; o proprietário não vê a ação", async ({ browser }) => {
    // Defeito 2 da prova ao vivo do Gerente (15/12): nenhuma superfície levava ao Pix. Um contrato limpo, sem pagamento.
    const contrato4 = await novoContrato();
    try {
      const m = await entrar(browser, morador.email, senha);
      await m.goto(`/dashboard/estadia/${contrato4}`, { waitUntil: "domcontentloaded" });
      const acao = m.getByTestId("checklist-primeiro_pagamento-acao");
      await expect(acao).toHaveText("Pagar com o Pix", { timeout: 20_000 });
      await expect(acao).toHaveAttribute("href", `/dashboard/estadia/${contrato4}/pagar`);
      await acao.click();
      await expect(m.getByTestId("pix-escolher").or(m.getByTestId("pix-codigo"))).toBeVisible({ timeout: 20_000 });
      await m.context().close();

      const d = await entrar(browser, dono.email, senha);
      await d.goto(`/dashboard/estadia/${contrato4}`, { waitUntil: "domcontentloaded" });
      await expect(d.getByTestId("checklist-primeiro_pagamento")).toBeVisible({ timeout: 20_000 });
      await expect(d.getByText("Pagar com o Pix")).toHaveCount(0);
      await d.context().close();
    } finally {
      await adm().from("contratos").delete().eq("id", contrato4);
    }
  });
});
