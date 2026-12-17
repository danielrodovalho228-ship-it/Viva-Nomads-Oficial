import { test, expect, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { gerarCodigoTotp } from "../fixtures/totp";
import {
  CHAVE_ANON,
  NO_LABORATORIO,
  URL_SUPABASE,
  adm,
  apagarContas,
  criarAdmin,
  criarConta,
  liberarLimiteLogin,
  liberarLimiteLoginIp,
  novaSenha,
  novoSufixo,
} from "../fixtures/laboratorio";

/*
  T2446 — Central da equipe, fatia 2a (mockup central-equipe-sequencia-completa, tela 4 "Fale com a Viva", aprovado pelo
  Daniel em 12/12/2026) @central-f2a. "O atendimento. A conversa é a mesma que a pessoa vê no lado dela." / "Marcar como
  resolvida" / "As conversas de atendimento são a única caixa que a equipe lê aqui. As conversas entre moradores e
  proprietários são deles, protegidas."
   1. O banco: só o servidor resolve pela função; autor que não é admin não passa (e o chamado não muda); um chamado já
      resolvido fica como está, sem linha no registo.
   2. A 390 px: a lista diz o contexto; o chamado diz a nota da caixa, e "Marcar como resolvida" resolve: o estado, o
      evento e a linha "atendimento_resolvido" no registo, com o nome de quem decidiu.
   3. A 1280 px: o registo de acções mostra a linha do atendimento resolvido.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const admin = { email: `equipe.t2446.${sufixo}@lab.vivanomads.test`, nome: "Rita Atendimento" };
const morador = { email: `morador.t2446.${sufixo}@lab.vivanomads.test`, nome: "Marina Costa", role: "tenant" as const };
const ASSUNTO = `Identidade recusada ${sufixo}`;
const ids: { admin?: string; morador?: string; chamado?: string; outro?: string; numero?: string } = {};
let segredoTotp = "";

async function entrarAdmin(browser: Browser, largura: number, destino: string, espera: RegExp): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: largura, height: largura === 1280 ? 900 : 844 } });
  const page = await ctx.newPage();
  await liberarLimiteLogin(admin.email);
  await liberarLimiteLoginIp();
  await page.goto("/auth?senha=1", { waitUntil: "domcontentloaded" });
  const campoEmail = page.locator('input[name="email"], input[type="email"]').first();
  const campoSenha = page.locator('input[name="password"], input[type="password"]').first();
  await expect(async () => {
    if (/verificar-codigo|\/dashboard|\/admin/.test(page.url())) return;
    if ((await campoEmail.inputValue({ timeout: 5_000 })) !== admin.email) await campoEmail.fill(admin.email, { timeout: 5_000 });
    if ((await campoSenha.inputValue({ timeout: 5_000 })) !== senha) await campoSenha.fill(senha, { timeout: 5_000 });
    await page.locator("form").getByRole("button", { name: /^entrar$/i }).click({ timeout: 5_000 });
    await page.waitForURL(/verificar-codigo|\/dashboard|\/admin/, { timeout: 15_000 });
  }).toPass({ timeout: 50_000 });
  await page.goto(destino, { waitUntil: "domcontentloaded" });
  if (/verificar-codigo/.test(page.url())) {
    await page.locator("#codigo-2fa").fill(gerarCodigoTotp(segredoTotp));
    await page.getByRole("button", { name: /confirmar e entrar/i }).click();
    await page.waitForURL(espera, { timeout: 30_000 });
  }
  return page;
}

async function semearChamado(status: string): Promise<{ id: string; numero: string }> {
  const agora = Date.now();
  const { data, error } = await adm()
    .from("chamados")
    .insert({
      usuario_id: ids.morador,
      tipo: "suporte",
      categoria: "conta",
      prioridade: "p3",
      status,
      canal: "site",
      assunto: ASSUNTO,
      responsavel_tipo: "humano",
      prazo_primeira_resposta: new Date(agora + 4 * 3_600_000).toISOString(),
      prazo_resolucao: new Date(agora + 48 * 3_600_000).toISOString(),
      simulacao: true,
    })
    .select("id, numero_publico")
    .single();
  if (error) throw error;
  await adm().from("chamado_mensagens").insert({ chamado_id: data.id, autor: "usuario", interno: false, corpo: "A minha identidade foi recusada duas vezes. A foto sai escura, o que faço?" });
  return { id: data.id as string, numero: data.numero_publico as string };
}
const chamado = async (id: string) => (await adm().from("chamados").select("status, resolvido_em").eq("id", id).single()).data as { status: string; resolvido_em: string | null };
const registoDo = async (id: string) =>
  ((await adm().from("registo_acoes_equipe").select("acao, alvo_tipo, alvo_rotulo, autor_nome, motivo").eq("alvo_id", id).order("id")).data ?? []) as { acao: string; alvo_tipo: string; alvo_rotulo: string; autor_nome: string; motivo: string | null }[];

test.describe("T2446 — Central, fatia 2a: Fale com a Viva @central-f2a", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  test.beforeAll(async () => {
    ids.admin = await criarAdmin(admin.email, admin.nome, senha);
    ids.morador = await criarConta(morador, senha);
    const c1 = await semearChamado("aguardando_usuario");
    ids.chamado = c1.id;
    ids.numero = c1.numero;
    ids.outro = (await semearChamado("resolvido")).id;
    const c = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    const { error: eLogin } = await c.auth.signInWithPassword({ email: admin.email, password: senha });
    if (eLogin) throw eLogin;
    const { data: fator, error: eEnroll } = await c.auth.mfa.enroll({ factorType: "totp", friendlyName: "t2446" });
    if (eEnroll) throw eEnroll;
    segredoTotp = fator!.totp.secret;
    const { data: desafio } = await c.auth.mfa.challenge({ factorId: fator!.id });
    const { error: eVer } = await c.auth.mfa.verify({ factorId: fator!.id, challengeId: desafio!.id, code: gerarCodigoTotp(segredoTotp) });
    if (eVer) throw eVer;
  });
  test.afterAll(async () => {
    const lista = [ids.chamado, ids.outro].filter(Boolean) as string[];
    if (lista.length) await adm().from("chamados").delete().in("id", lista);
    await apagarContas([ids.admin, ids.morador]);
  });

  test("1. o banco: só o servidor resolve; quem não é admin não passa; o já resolvido fica como está", async () => {
    const pessoa = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    await pessoa.auth.signInWithPassword({ email: morador.email, password: senha });
    const { error: ePessoa } = await pessoa.rpc("resolver_atendimento", { p_autor: ids.morador, p_chamado: ids.chamado, p_detalhe: "x" });
    expect(ePessoa, "a pessoa não chama a função").not.toBeNull();
    const { error: eAutor } = await adm().rpc("resolver_atendimento", { p_autor: ids.morador, p_chamado: ids.chamado, p_detalhe: "x" });
    expect(eAutor?.message ?? "").toMatch(/admin/);
    expect((await chamado(ids.chamado!)).status, "nada mudou").toBe("aguardando_usuario");
    const { data: nada, error: eJa } = await adm().rpc("resolver_atendimento", { p_autor: ids.admin, p_chamado: ids.outro, p_detalhe: "x" });
    expect(eJa).toBeNull();
    expect(nada).toBeNull();
    expect(await registoDo(ids.chamado!)).toEqual([]);
    expect(await registoDo(ids.outro!)).toEqual([]);
  });

  test("2. a 390 px: a lista diz o contexto; o chamado diz a nota e 'Marcar como resolvida' entra no registo", async ({ browser }) => {
    const page = await entrarAdmin(browser, 390, "/admin/atendimento?simulacoes=1", /\/admin\/atendimento/);
    await expect(page.getByTestId("fale-central-contexto")).toHaveText("O atendimento. A conversa é a mesma que a pessoa vê no lado dela.");
    await page.goto(`/admin/atendimento/${ids.chamado}`, { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("fale-central-nota")).toHaveText("As conversas de atendimento são a única caixa que a equipe lê aqui. As conversas entre moradores e proprietários são deles, protegidas.");
    await expect(page.getByRole("button", { name: "Marcar como resolvido", exact: true })).toHaveCount(0);
    await page.screenshot({ path: `${SAIDA}/t2446-central-chamado-390.png`, fullPage: true });
    await page.getByTestId("chamado-acoes").getByRole("button", { name: "Marcar como resolvida", exact: true }).click();
    await expect.poll(async () => (await chamado(ids.chamado!)).status, { timeout: 20_000 }).toBe("resolvido");
    expect((await chamado(ids.chamado!)).resolvido_em).not.toBeNull();
    expect(await registoDo(ids.chamado!)).toEqual([
      { acao: "atendimento_resolvido", alvo_tipo: "atendimento", alvo_rotulo: `Chamado ${ids.numero} · ${ASSUNTO}`, autor_nome: admin.nome, motivo: null },
    ]);
    const { data: ev } = await adm().from("chamado_eventos").select("acao, de, para, ator_id").eq("chamado_id", ids.chamado!).eq("acao", "status");
    expect(ev).toEqual([{ acao: "status", de: "aguardando_usuario", para: "resolvido", ator_id: ids.admin }]);
    await expect(page.getByTestId("chamado-acoes").getByRole("button", { name: "Marcar como resolvida", exact: true })).toHaveCount(0, { timeout: 20_000 });
    await page.context().close();
  });

  test("3. a 1280 px: o registo de acções mostra o atendimento resolvido", async ({ browser }) => {
    const page = await entrarAdmin(browser, 1280, "/admin/registo", /\/admin\/registo/);
    await expect(page.getByText(`Chamado ${ids.numero} · ${ASSUNTO}`).first()).toBeVisible({ timeout: 20_000 });
    await page.screenshot({ path: `${SAIDA}/t2446-central-registo-1280.png`, fullPage: true });
    await page.context().close();
  });
});
