import { test, expect, type Browser } from "@playwright/test";
import { conversationId } from "../../../src/lib/messages/conversation-id";
import { NO_LABORATORIO, adm, apagarContas, criarConta, criarImovelPronto, entrar, gravarMensagem, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2235 — E1161 @E1161 (ORDEM-DUET-1738). A regra única do interruptor "Avisos por e-mail", ponta a ponta, com as DUAS
  contas de teste com o e-mail DESLIGADO (profiles.notif_email = false). Conta de teste segue a mesma regra de todos
  (R11): a caixa de QA (emails_teste) recebe exatamente o que a caixa real receberia.
   1. Decisão chega sempre: o morador assina o contrato pela tela — o código de assinatura (segurança) chega à caixa
      dele, e o e-mail de contrato ao dono ("Falta a sua assinatura", decisão) chega à caixa do dono.
   2. Mensagem não: o morador escreve ao dono pela tela — o sino do dono acende (new_message) e nenhum e-mail
      new_message chega à caixa do dono.
   3. Visita cancelada: o morador cancela a visita pela tela — o dono tem UM aviso no sino (visita_cancelada) e nenhum
      e-mail; nenhuma terceira conta recebe nada.
  Simulação declarada: candidatura, proposta aceite, contrato aguardando assinatura, check-in e visita gravados pelo
  laboratório (o caminho da t2225 e da t1808). Só contas de teste. Laboratório; não é prova ao vivo no site.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t2235.${sufixo}@lab.vivanomads.test`, nome: "Dora Desligada", role: "owner" as const };
const inq = { email: `inq.t2235.${sufixo}@lab.vivanomads.test`, nome: "Ines Desligada", role: "tenant" as const };
const terceiro = { email: `terc.t2235.${sufixo}@lab.vivanomads.test`, nome: "Tito Terceiro", role: "tenant" as const };
const ids: Record<string, string> = {};
const TITULO = `[TESTE QA] Studio desligado t2235 ${sufixo}`;
const TITULO_VISITA = `[TESTE QA] Casa da visita t2235 ${sufixo}`;
const dia = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);

type Email = { evento: string; corpo: string };
const caixa = async (usuario: string, evento?: string): Promise<Email[]> => {
  let q = adm().from("emails_teste").select("evento, corpo").eq("usuario_id", usuario);
  if (evento) q = q.eq("evento", evento);
  return ((await q).data ?? []) as Email[];
};
const sinos = async (usuario: string, evento: string, ref?: string) => {
  let q = adm().from("avisos").select("id").eq("usuario_id", usuario).eq("evento", evento);
  if (ref) q = q.eq("ref_id", ref);
  return (await q).data ?? [];
};

async function codigoDaCaixa(usuarioId: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const { data } = await adm().from("emails_teste").select("corpo").eq("usuario_id", usuarioId).eq("evento", "contract_signature_code").order("criado_em", { ascending: false }).limit(1);
    const m = /":\s*(\d{6})\s*$/m.exec(String(data?.[0]?.corpo ?? "").trim());
    if (m) return m[1];
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("O código de assinatura (segurança) não chegou à caixa de testes em 30 s com o e-mail desligado.");
}

async function assinarComoMorador(browser: Browser) {
  const page = await entrar(browser, inq.email, senha);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/dashboard/locacoes/${ids.contrato}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("form-assinar")).toBeVisible({ timeout: 20_000 });
  await page.getByTestId("assinar-pedir-codigo").click();
  await expect(page.getByText(/Enviamos 6 números/)).toBeVisible({ timeout: 45_000 });
  await page.getByTestId("assinar-aceite").check();
  await page.getByTestId("assinar-codigo").fill(await codigoDaCaixa(ids.inq));
  await page.getByTestId("assinar-enviar").click();
  await expect(page.getByTestId("form-assinar")).toHaveCount(0, { timeout: 45_000 });
  await page.context().close();
}

test.describe("T2235 — E1161: com o e-mail desligado, a decisão chega, a mensagem não, e o sino aparece uma vez @E1161", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });

  test.beforeAll(async () => {
    ids.dono = await criarConta(dono, senha);
    ids.inq = await criarConta(inq, senha);
    ids.terceiro = await criarConta(terceiro, senha);
    const { error: eT } = await adm().from("profiles").update({ is_teste: true, notif_email: false }).in("id", [ids.dono, ids.inq, ids.terceiro]);
    if (eT) throw eT;

    // Contrato aguardando as assinaturas (o caminho da t2225).
    ids.imovel = await criarImovelPronto(ids.dono, TITULO, { ativo: true, preco: 3200 });
    const { error: e1 } = await adm()
      .from("properties")
      .update({ condo_fee: 0, utilities_mode: "fixed", utilities_estimate: 150, prep_fee: 0, checkout_cleaning_enabled: false, checkout_cleaning_fee: 0, limpeza_estadia: null, min_period_days: 30, max_period_days: 180 })
      .eq("id", ids.imovel);
    if (e1) throw e1;
    const { data: l, error: eL } = await adm().from("leads").insert({ owner_id: ids.dono, tenant_id: ids.inq, property_id: ids.imovel, status: "accepted", inicio_desejado: dia(10), fim_desejado: dia(39) }).select("id").single();
    if (eL) throw eL;
    ids.lead = l.id as string;
    const { data: p, error: eP } = await adm()
      .from("propostas")
      .insert({ numero: `ORC-T2235-${sufixo}`, lead_id: ids.lead, property_id: ids.imovel, owner_id: ids.dono, tenant_id: ids.inq, status: "aceita", versao_atual: 1, validade_dias: 7, valida_ate: new Date(Date.now() + 7 * 86_400_000).toISOString(), aceita_em: new Date().toISOString() })
      .select("id")
      .single();
    if (eP) throw eP;
    ids.proposta = p.id as string;
    const { error: eV } = await adm().from("proposta_versoes").insert({
      proposta_id: ids.proposta, versao: 1, autor: "owner", valor_base: 3200, valor_mensal: 3200, meses: 1, dias: 30, data_entrada: dia(10),
      consumo: 150, limpeza_unica: 0, total_mensal: 3350, total_contrato: 3350,
    });
    if (eV) throw eV;
    const { data: c, error: eC } = await adm()
      .from("contratos")
      .insert({
        lead_id: ids.lead, property_id: ids.imovel, tenant_id: ids.inq, owner_plan: "essential", faixa: "media_estadia", proposta_id: ids.proposta,
        prazo_total_dias: 30, aluguel_mensal: 3200, tamanho_bloco_meses: 1, comissao_percent: 0.1, comissao_valor: 320,
        qtd_ocupantes: 1, status: "ativo", garantia: "caucao",
      })
      .select("id")
      .single();
    if (eC) throw eC;
    ids.contrato = c.id as string;
    const { error: eB } = await adm().from("contrato_blocos").insert({ contrato_id: ids.contrato, numero_bloco: 1, inicio: dia(10), fim: dia(39), meses: 1, valor: 3200, caucao: 1600, status: "ativo" });
    if (eB) throw eB;
    const { error: eK } = await adm().from("contratos_checkin").insert({ contrato_id: ids.contrato, horario: "14:00", instrucoes: "Chave na portaria, apto 12.", plantao: "34999990000" });
    if (eK) throw eK;

    // A conversa (o caminho da t2205) e a visita pedida (o caminho da t1808).
    await gravarMensagem(ids.dono, ids.inq, ids.imovel, "Olá! Pode perguntar por aqui.", conversationId(ids.inq, ids.dono, ids.imovel));
    ids.imovelVisita = await criarImovelPronto(ids.dono, TITULO_VISITA, { ativo: true, preco: 3200 });
    const { data: v, error: eVi } = await adm()
      .from("visitas_video")
      .insert({ property_id: ids.imovelVisita, owner_id: ids.dono, tenant_id: ids.inq, horarios: [new Date(Date.now() + 3 * 86_400_000).toISOString()], modalidade: "video" })
      .select("id")
      .single();
    if (eVi) throw eVi;
    ids.visita = v.id as string;
  });

  test.afterAll(async () => {
    const contas = [ids.dono, ids.inq, ids.terceiro].filter(Boolean);
    if (contas.length) {
      await adm().from("emails_teste").delete().in("usuario_id", contas);
      await adm().from("avisos").delete().in("usuario_id", contas);
    }
    if (ids.visita) await adm().from("visitas_video").delete().eq("id", ids.visita);
    if (ids.imovel) await adm().from("messages").delete().eq("property_id", ids.imovel);
    if (ids.contrato) {
      await adm().from("contratos_checkin").delete().eq("contrato_id", ids.contrato);
      await adm().from("contrato_blocos").delete().eq("contrato_id", ids.contrato);
      await adm().from("contratos").delete().eq("id", ids.contrato);
    }
    if (ids.proposta) await adm().from("proposta_versoes").delete().eq("proposta_id", ids.proposta);
    if (ids.lead) {
      await adm().from("propostas").delete().eq("lead_id", ids.lead);
      await adm().from("leads").delete().eq("id", ids.lead);
    }
    await apagarContas(contas);
  });

  test("1. decisão chega sempre: o código (segurança) e o e-mail do contrato ao dono chegam com o e-mail desligado", async ({ browser }) => {
    await assinarComoMorador(browser);
    await expect
      .poll(async () => (await caixa(ids.dono, "contract_status")).filter((e) => /Falta a sua assinatura/.test(e.corpo)).length, {
        timeout: 30_000,
        message: "o e-mail de contrato (decisão) chega à caixa do dono com o interruptor desligado",
      })
      .toBe(1);
  });

  test("2. mensagem não: o sino do dono acende e nenhum e-mail new_message chega", async ({ browser }) => {
    const p = await entrar(browser, inq.email, senha);
    await p.goto("/dashboard/mensagens", { waitUntil: "domcontentloaded" });
    const conversa = p.getByRole("button", { name: new RegExp(TITULO.replace(/[[\]]/g, "\\$&")) }).first();
    await expect(conversa).toBeVisible({ timeout: 30_000 });
    await conversa.click();
    await p.getByTestId("mensagem-campo").fill(`Posso visitar no sábado? ${sufixo}`);
    await p.getByRole("button", { name: "Enviar", exact: true }).click();
    // A página fica aberta até o sino acender (o notify() corre depois da resposta — padrão da t2205).
    await expect.poll(async () => (await sinos(ids.dono, "new_message")).length, { timeout: 30_000, message: "o sino do dono acende" }).toBeGreaterThanOrEqual(1);
    await p.context().close();
    expect(await caixa(ids.dono, "new_message"), "mensagens: o interruptor corta o e-mail").toHaveLength(0);
  });

  test("3. visita cancelada: UM aviso no sino do dono, nenhum e-mail, e a terceira conta não recebe nada", async ({ browser }) => {
    const p = await entrar(browser, inq.email, senha);
    await p.goto("/dashboard/visitas", { waitUntil: "domcontentloaded" });
    const cartao = p.getByTestId("cartao-visita").filter({ hasText: TITULO_VISITA });
    await expect(cartao.getByTestId("visita-cancelar-morador")).toBeVisible({ timeout: 30_000 });
    await cartao.getByTestId("visita-cancelar-morador").click();
    await cartao.getByTestId("visita-cancelar-confirmar").click();
    await expect
      .poll(async () => (await adm().from("visitas_video").select("status").eq("id", ids.visita).single()).data?.status, { timeout: 30_000, message: "a visita fica cancelada" })
      .toBe("cancelado");
    await p.context().close();
    // O aviso da visita cancelada grava-se sem ref_id (avisarVisitaCancelada não passa refId, como na main): conta-se por
    // evento e pessoa — o dono só tem esta visita.
    await expect.poll(async () => (await sinos(ids.dono, "visita_cancelada")).length, { timeout: 30_000, message: "um aviso no sino do dono" }).toBe(1);
    expect(await caixa(ids.dono, "visita_cancelada"), "outros: o interruptor corta o e-mail").toHaveLength(0);
    expect(await caixa(ids.terceiro), "a terceira conta não recebe e-mail nenhum").toHaveLength(0);
    expect((await adm().from("avisos").select("id").eq("usuario_id", ids.terceiro)).data ?? [], "nem aviso no sino").toHaveLength(0);
  });
});
