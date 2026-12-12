import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { authFile } from "../fixtures/auth";
import { hasAccount } from "../fixtures/accounts";
import { CHAVE_ANON, NO_LABORATORIO, URL_SUPABASE, adm, apagarContas, criarConta, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2448 — Central da equipe, fatia 3a (mockup central-equipe-sequencia-completa, tela 6 "Contas e pessoas", aprovado pelo
  Daniel em 12/12/2026) @central-f3a. "Procurar por nome, e-mail ou telefone. A ficha mostra o estado, não a vida da
  pessoa." / "As conversas … não se abrem aqui. O atendimento lê só as conversas do Fale com a Viva."
   1. O banco (0402): só o servidor marca; quem não é admin não passa (e a conta não muda); marcar o que já está marcado
      não escreve nada; marcar e desmarcar entram no registo de acções.
   2. A 390 px: a lista diz o contexto e a nota, e a busca acha a pessoa pelo telefone e pelo e-mail.
  Marcar e desmarcar pela tela, com o registo, estão no T241 caso 2.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const pessoa = { email: `marina.t2448.${sufixo}@lab.vivanomads.test`, nome: `Marina Costa ${sufixo}`, role: "tenant" as const };
const TELEFONE = `349${String(Date.now()).slice(-8)}`;
const ids: { pessoa?: string; equipe?: string } = {};
const registo = async () => ((await adm().from("registo_acoes_equipe").select("acao, alvo_tipo, alvo_rotulo").eq("alvo_id", ids.pessoa!).order("id")).data ?? []) as Record<string, unknown>[];
const isTeste = async () => ((await adm().from("profiles").select("is_teste").eq("id", ids.pessoa!).single()).data?.is_teste ?? null) as boolean | null;

test.describe("T2448 — Central, fatia 3a: contas e pessoas @central-f3a", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.skip(!hasAccount("admin"), "conta admin do laboratório não configurada");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.pessoa = await criarConta(pessoa, senha);
    await adm().from("profiles").update({ phone: TELEFONE }).eq("id", ids.pessoa);
    const { data } = await adm().from("profiles").select("id").eq("role", "admin").limit(1).single();
    ids.equipe = data!.id as string;
  });
  test.afterAll(async () => {
    await apagarContas([ids.pessoa]);
  });

  test("1. o banco: só o servidor; quem não é admin não passa; o já marcado não escreve; marcar e desmarcar no registo", async () => {
    const sessao = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    await sessao.auth.signInWithPassword({ email: pessoa.email, password: senha });
    const { error: eSessao } = await sessao.rpc("marcar_conta_teste", { p_autor: ids.pessoa, p_perfil: ids.pessoa, p_marcar: true });
    expect(eSessao, "a pessoa não chama a função").not.toBeNull();
    const { error: eAutor } = await adm().rpc("marcar_conta_teste", { p_autor: ids.pessoa, p_perfil: ids.pessoa, p_marcar: true });
    expect(eAutor?.message ?? "").toMatch(/admin/);
    expect(await isTeste()).toBe(false);
    const { data: nada, error: eNada } = await adm().rpc("marcar_conta_teste", { p_autor: ids.equipe, p_perfil: ids.pessoa, p_marcar: false });
    expect(eNada).toBeNull();
    expect(nada, "já desmarcada: nada a fazer").toBeNull();
    expect(await registo()).toEqual([]);
    const { error: eMarca } = await adm().rpc("marcar_conta_teste", { p_autor: ids.equipe, p_perfil: ids.pessoa, p_marcar: true });
    expect(eMarca).toBeNull();
    expect(await isTeste()).toBe(true);
    const { error: eDesmarca } = await adm().rpc("marcar_conta_teste", { p_autor: ids.equipe, p_perfil: ids.pessoa, p_marcar: false });
    expect(eDesmarca).toBeNull();
    expect(await isTeste()).toBe(false);
    expect(await registo()).toEqual([
      { acao: "conta_marcada_teste", alvo_tipo: "conta", alvo_rotulo: pessoa.nome },
      { acao: "conta_desmarcada_teste", alvo_tipo: "conta", alvo_rotulo: pessoa.nome },
    ]);
  });

  test("2. a 390 px: o contexto, a nota, e a busca pelo telefone e pelo e-mail", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: authFile("admin"), viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    const telefoneEscrito = `(${TELEFONE.slice(0, 2)}) ${TELEFONE.slice(2, 7)}-${TELEFONE.slice(7)}`;
    await page.goto(`/admin/usuarios?q=${encodeURIComponent(telefoneEscrito)}`, { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("contas-central-contexto")).toHaveText("Procurar por nome, e-mail ou telefone. A ficha mostra o estado, não a vida da pessoa.", { timeout: 25_000 });
    await expect(page.getByTestId("contas-central-nota")).toHaveText("As conversas entre moradores e proprietários não se abrem aqui. O atendimento lê só as conversas do Fale com a Viva.");
    await expect(page.locator(`[data-testid="conta-teste"][data-usuario-id="${ids.pessoa}"]`).first()).toBeAttached();
    await page.screenshot({ path: `tests/laboratorio/saida/t2448-central-contas-390.png`, fullPage: true });
    await page.goto(`/admin/usuarios?q=${encodeURIComponent(pessoa.email)}`, { waitUntil: "domcontentloaded" });
    await expect(page.locator(`[data-testid="conta-teste"][data-usuario-id="${ids.pessoa}"]`).first()).toBeAttached({ timeout: 25_000 });
    await ctx.close();
  });
});
