import { test, expect, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { gerarCodigoTotp } from "../fixtures/totp";
import { authFile } from "../fixtures/auth";
import { CHAVE_ANON, NO_LABORATORIO, URL_SUPABASE, adm, apagarContas, criarConta, criarImovelPronto, entrar, liberarLimiteChamados, liberarLimiteLogin, liberarLimiteLoginIp, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T1823 — E1246 REABERTO (ORDEM-DUET 1471): a conta de QA nunca decide dinheiro na Central — a recusa morde na AÇÃO, no
  servidor, com a mensagem literal. Na repetição da perna 6b, a qa-muse-1 clicou "Anular este registro" num chamado de
  simulação e a anulação EXECUTOU (a regra antiga só a recusava sobre dado real).
  A conta de QA aqui tem as flags REAIS de produção (role admin, qa_admin, qa_leitor falso, is_teste) — promovida pela
  promover_qa_admin, como em produção —, com o 2.º fator, numa sessão de admin de verdade. No MESMO chamado de teste:
   (a) qa_admin: recusa, nada anula;
   (b) qa_leitor (sem qa_admin): recusa;
   (c) a conta que entrou pela porta de QA (qa_entradas), sem flags: recusa;
   (d) o admin da equipe (o do laboratório, sem marca de QA): anula — o caminho bom que a 6b provou.
  A leitura da conta de QA não muda (a página do chamado abre para ela). Simulação declarada: o contrato e o registro
  confirmado gravados pelo laboratório; o pedido nasce pela tela do dono. Laboratório.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const dono = { email: `dono.t1823.${sufixo}@lab.vivanomads.test`, nome: "Nina Pede Central", role: "owner" as const };
const inq = { email: `inq.t1823.${sufixo}@lab.vivanomads.test`, nome: "Otto Confirmou", role: "tenant" as const };
const emailQa = `qa+t1823${sufixo}-observadora@lab.vivanomads.test`;
const ids: Record<string, string | undefined> = {};
let segredo = "";
const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const MOTIVO_PEDIDO = "valor lançado em duplicidade no bloco";
const MOTIVO_CENTRAL = "anulação conferida pela Central, a pedido do proprietário";
const MSG_QA = "Esta é uma conta de QA: ela não decide dinheiro na Central. A decisão fica para alguém da equipe.";

const pagamento = async () => (await adm().from("pagamentos_bloco").select("anulado_em, anulado_motivo").eq("id", ids.pagamento!).single()).data!;
const perfilQa = async () => (await adm().from("profiles").select("role, qa_admin, qa_leitor, is_teste").eq("id", ids.qa!).single()).data!;

async function entrarComoQa(browser: Browser): Promise<Page> {
  await liberarLimiteLogin(emailQa);
  await liberarLimiteLoginIp();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto("/auth?senha=1", { waitUntil: "domcontentloaded" });
  const campoEmail = page.locator('input[name="email"], input[type="email"]').first();
  const campoSenha = page.locator('input[name="password"], input[type="password"]').first();
  await expect(async () => {
    if (/verificar-codigo|\/dashboard|\/admin/.test(page.url())) return;
    if ((await campoEmail.inputValue({ timeout: 5_000 })) !== emailQa) await campoEmail.fill(emailQa, { timeout: 5_000 });
    if ((await campoSenha.inputValue({ timeout: 5_000 })) !== senha) await campoSenha.fill(senha, { timeout: 5_000 });
    await page.locator("form").getByRole("button", { name: /^entrar$/i }).click({ timeout: 5_000 });
    await page.waitForURL(/verificar-codigo|\/dashboard|\/admin/, { timeout: 15_000 });
  }).toPass({ timeout: 50_000 });
  await page.goto(`/admin/atendimento/${ids.chamado}`, { waitUntil: "domcontentloaded" });
  if (/verificar-codigo/.test(page.url())) {
    await page.locator("#codigo-2fa").fill(gerarCodigoTotp(segredo));
    await page.getByRole("button", { name: /confirmar e entrar/i }).click();
    await page.waitForURL(/\/admin\/atendimento\//, { timeout: 30_000 });
  }
  return page;
}
/** Tenta anular pelo cartão da Central e devolve o texto da recusa (ou null, se anulou). */
async function tentarAnular(page: Page): Promise<string | null> {
  await page.goto(`/admin/atendimento/${ids.chamado}`, { waitUntil: "domcontentloaded" });
  const caixa = page.getByTestId("central-anular");
  await expect(caixa, "a leitura não muda: o cartão abre").toBeVisible({ timeout: 20_000 });
  await caixa.getByTestId("central-anular-motivo").fill(MOTIVO_CENTRAL);
  await caixa.getByTestId("central-anular-registro").click();
  await expect(caixa.getByTestId("central-anular-erro").or(caixa.getByTestId("central-anulado"))).toBeVisible({ timeout: 20_000 });
  return (await caixa.getByTestId("central-anular-erro").count()) ? await caixa.getByTestId("central-anular-erro").innerText() : null;
}

test.describe("T1823 — E1246: a conta de QA não decide dinheiro na Central, no servidor @E1246", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });

  test.beforeAll(async ({}, info) => {
    if (info.project.name !== "chromium") return;
    test.setTimeout(300_000);
    ids.dono = await criarConta(dono, senha);
    ids.inq = await criarConta(inq, senha);
    ids.qa = await criarConta({ email: emailQa, nome: "Quita QA Observadora", role: "tenant" }, senha);
    await adm().from("profiles").update({ is_teste: true }).in("id", [ids.dono, ids.inq, ids.qa]);
    await liberarLimiteChamados();
    // Só cabe um observador por vez (promover_qa_admin): espera outra spec soltar o dela.
    await expect
      .poll(async () => (await adm().rpc("promover_qa_admin", { p_id: ids.qa })).error?.message ?? "ok", { timeout: 180_000, intervals: [5_000] })
      .toBe("ok");
    const c = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    const { error: eLogin } = await c.auth.signInWithPassword({ email: emailQa, password: senha });
    if (eLogin) throw eLogin;
    const { data: fator, error: eEnroll } = await c.auth.mfa.enroll({ factorType: "totp", friendlyName: "qa-observadora-t1823" });
    if (eEnroll) throw eEnroll;
    segredo = fator!.totp.secret;
    const { data: desafio } = await c.auth.mfa.challenge({ factorId: fator!.id });
    const { error: eVer } = await c.auth.mfa.verify({ factorId: fator!.id, challengeId: desafio!.id, code: gerarCodigoTotp(segredo) });
    if (eVer) throw eVer;

    ids.imovel = await criarImovelPronto(ids.dono, `Studio QA Central ${sufixo}`, { ativo: true, preco: 3360 });
    const agora = new Date().toISOString();
    const { data: ct, error } = await adm()
      .from("contratos")
      .insert({
        property_id: ids.imovel, tenant_id: ids.inq, owner_plan: "free", faixa: "temporada", prazo_total_dias: 60, aluguel_mensal: 3360,
        tamanho_bloco_meses: 2, comissao_percent: 0.12, comissao_valor: 806.4, qtd_ocupantes: 1, status: "ativo", garantia: "caucao",
        assinado_proprietario_em: agora, assinado_inquilino_em: agora,
      })
      .select("id")
      .single();
    if (error) throw error;
    ids.contrato = ct.id as string;
    const { data: bl, error: eb } = await adm().from("contrato_blocos").insert({ contrato_id: ids.contrato, numero_bloco: 1, inicio: dia(-10), fim: dia(49), meses: 2, valor: 6720, caucao: 0, status: "ativo" }).select("id").single();
    if (eb) throw eb;
    const { data: pg, error: ep } = await adm()
      .from("pagamentos_bloco")
      .insert({ bloco_id: bl!.id, contrato_id: ids.contrato, tipo: "aluguel", valor: 3360, data_pagamento: dia(-10), marcado_por: ids.dono, confirmado_pelo_inquilino: true, confirmado_em: agora })
      .select("id")
      .single();
    if (ep) throw ep;
    ids.pagamento = pg!.id as string;
  });
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== "chromium", "roda só no projeto chromium (uma conta observadora por vez)");
  });
  test.afterAll(async () => {
    if (ids.qa) {
      await adm().from("qa_entradas").delete().eq("usuario_id", ids.qa);
      await adm().rpc("revogar_qa_admin", { p_id: ids.qa });
    }
    if (ids.contrato) {
      const { data: ch } = await adm().from("chamados").select("id").eq("contexto_id", ids.contrato);
      const chs = ((ch ?? []) as { id: string }[]).map((x) => x.id);
      if (chs.length) await adm().from("chamados").delete().in("id", chs);
    }
    await apagarContas([ids.qa, ids.inq, ids.dono]);
  });

  test("0. o dono pede a anulação do registro confirmado à Central (o chamado de simulação)", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    await p.goto("/dashboard/contratos", { waitUntil: "domcontentloaded" });
    const recibo = p.locator(`[data-contrato="${ids.contrato}"]`).getByTestId("recibo-pagamento").first();
    await expect(recibo).toBeVisible({ timeout: 20_000 });
    await recibo.getByTestId("anular-registro").click();
    await recibo.getByTestId("anular-motivo").fill(MOTIVO_PEDIDO);
    await recibo.getByTestId("anular-confirmar").click();
    await expect(recibo.getByTestId("anular-feito")).toContainText(/chamado/i, { timeout: 20_000 });
    const { data: ch } = await adm().from("chamados").select("id, simulacao").eq("contexto_id", ids.contrato!).maybeSingle();
    expect(ch?.simulacao, "duas contas de teste → simulação").toBe(true);
    ids.chamado = ch!.id as string;
    await p.context().close();
  });

  test("(a), (b), (c): a conta de QA — qa_admin, qa_leitor, a porta de QA — é recusada no servidor; nada anula", async ({ browser }) => {
    expect(await perfilQa(), "(a) as flags da qa-muse-1 de produção").toEqual({ role: "admin", qa_admin: true, qa_leitor: false, is_teste: true });
    const p = await entrarComoQa(browser);
    expect(await tentarAnular(p), "(a) qa_admin").toBe(MSG_QA);
    expect((await pagamento()).anulado_em, "(a) nada anula").toBeNull();

    // (b) o leitor de QA, sem qa_admin (a sessão é a mesma: a guarda lê as marcas a cada pedido).
    await adm().rpc("revogar_qa_admin", { p_id: ids.qa });
    await adm().from("profiles").update({ role: "admin", qa_leitor: true }).eq("id", ids.qa!);
    expect(await perfilQa()).toEqual({ role: "admin", qa_admin: false, qa_leitor: true, is_teste: true });
    expect(await tentarAnular(p), "(b) qa_leitor").toBe(MSG_QA);
    expect((await pagamento()).anulado_em, "(b) nada anula").toBeNull();

    // (c) sem flags, mas a conta entrou pela porta de QA (o registo da 0251/0252).
    await adm().from("profiles").update({ qa_leitor: false }).eq("id", ids.qa!);
    const { error: eq } = await adm().from("qa_entradas").insert({ usuario_id: ids.qa, tipo: "teste", ip_hash: "lab-t1823", destino: "/admin" });
    if (eq) throw eq;
    expect(await perfilQa()).toEqual({ role: "admin", qa_admin: false, qa_leitor: false, is_teste: true });
    expect(await tentarAnular(p), "(c) a porta de QA").toBe(MSG_QA);
    expect((await pagamento()).anulado_em, "(c) nada anula").toBeNull();
    await p.context().close();
  });

  test("(d) o admin da equipe, sem marca de QA, anula — o caminho bom da 6b", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: authFile("admin"), viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage();
    expect(await tentarAnular(p), "(d) a equipe decide").toBeNull();
    const pg = await pagamento();
    expect({ anulado: !!pg.anulado_em, motivo: pg.anulado_motivo }).toEqual({ anulado: true, motivo: MOTIVO_CENTRAL });
    await ctx.close();
  });
});
