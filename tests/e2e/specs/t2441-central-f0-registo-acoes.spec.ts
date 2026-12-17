import { test, expect, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { gerarCodigoTotp } from "../fixtures/totp";
import { CHAVE_ANON, NO_LABORATORIO, URL_SUPABASE, adm, apagarContas, criarAdmin, criarConta, entrar, liberarLimiteLogin, liberarLimiteLoginIp, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2441 — Central da equipe, fatia 0 (mockup central-equipe-sequencia-completa, tela 7 "Registo de acções", aprovado pelo
  Daniel em 12/12/2026; a fatia 0 nasce antes das outras por decisão do Gerente, porque o registo é trava de lançamento
  do dinheiro) @central-f0.
   1. O banco: a função do servidor grava com o autor admin; recusa autor que não é admin e a recusa sem motivo; o
      registo não se edita nem se apaga, nem com a chave de serviço; quem não é admin não lê nem grava direto.
   2. A tela, a 390 e a 1280: "Registo de acções" na barra do admin, o texto do mockup, as linhas da mais nova para a
      mais antiga com quem e quando, "motivo registado" abre o motivo, e a nota do dinheiro. Quem não é admin: 404.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const admin = { email: `equipe.t2441.${sufixo}@lab.vivanomads.test`, nome: "Dani Registo" };
const dono = { email: `dono.t2441.${sufixo}@lab.vivanomads.test`, nome: "Paulo Registo", role: "owner" as const };
const ids: { admin?: string; dono?: string } = {};
let segredoTotp = "";

async function entrarAdmin(browser: Browser, largura: number): Promise<Page> {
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
  await page.goto("/admin/registo", { waitUntil: "domcontentloaded" });
  if (/verificar-codigo/.test(page.url())) {
    await page.locator("#codigo-2fa").fill(gerarCodigoTotp(segredoTotp));
    await page.getByRole("button", { name: /confirmar e entrar/i }).click();
    await page.waitForURL(/\/admin\/registo/, { timeout: 30_000 });
  }
  return page;
}

const registar = (p: Record<string, unknown>) =>
  adm().rpc("registar_acao_equipe", { p_autor: ids.admin, p_alvo_id: null, p_motivo: null, ...p });

test.describe("T2441 — Central, fatia 0: o registo de acções @central-f0", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  test.beforeAll(async () => {
    ids.admin = await criarAdmin(admin.email, admin.nome, senha);
    ids.dono = await criarConta(dono, senha);
    const c = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    const { error: eLogin } = await c.auth.signInWithPassword({ email: admin.email, password: senha });
    if (eLogin) throw eLogin;
    const { data: fator, error: eEnroll } = await c.auth.mfa.enroll({ factorType: "totp", friendlyName: "t2441" });
    if (eEnroll) throw eEnroll;
    segredoTotp = fator!.totp.secret;
    const { data: desafio } = await c.auth.mfa.challenge({ factorId: fator!.id });
    const { error: eVer } = await c.auth.mfa.verify({ factorId: fator!.id, challengeId: desafio!.id, code: gerarCodigoTotp(segredoTotp) });
    if (eVer) throw eVer;
  });
  test.afterAll(async () => {
    await apagarContas([ids.admin, ids.dono]);
  });

  test("1. o banco: grava pelo servidor com autor admin, exige o motivo, não se edita nem se apaga", async () => {
    const { data: idAprov, error: e1 } = await registar({ p_acao: "anuncio_aprovado", p_alvo_tipo: "anuncio", p_alvo_rotulo: `Casa 3 quartos, Tibery ${sufixo}` });
    expect(e1).toBeNull();
    expect(typeof idAprov === "number" || typeof idAprov === "string").toBe(true);
    const { error: e2 } = await registar({ p_acao: "documento_recusado", p_alvo_tipo: "documento", p_alvo_rotulo: `Matrícula do imóvel ${sufixo}` });
    expect(e2, "recusar sem motivo").not.toBeNull();
    const { error: e3 } = await registar({ p_acao: "documento_recusado", p_alvo_tipo: "documento", p_alvo_rotulo: `Matrícula do imóvel ${sufixo}`, p_motivo: "Matrícula ilegível" });
    expect(e3).toBeNull();
    const { error: e4 } = await registar({ p_autor: ids.dono, p_acao: "anuncio_aprovado", p_alvo_tipo: "anuncio", p_alvo_rotulo: `Outro ${sufixo}` });
    expect(e4, "autor que não é admin").not.toBeNull();

    const { data: linha } = await adm().from("registo_acoes_equipe").select("id, autor_id, autor_nome, motivo").eq("id", idAprov).single();
    expect(linha).toMatchObject({ autor_id: ids.admin, autor_nome: admin.nome, motivo: null });
    const { error: eUpd } = await adm().from("registo_acoes_equipe").update({ autor_nome: "Outra pessoa" }).eq("id", idAprov);
    expect(eUpd?.code).toBe("42501");
    const { error: eDel } = await adm().from("registo_acoes_equipe").delete().eq("id", idAprov);
    expect(eDel?.code).toBe("42501");
    const { data: ainda } = await adm().from("registo_acoes_equipe").select("autor_nome").eq("id", idAprov).single();
    expect(ainda?.autor_nome).toBe(admin.nome);

    // Quem não é admin: não lê, não grava direto, não chama a função.
    const c = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    await c.auth.signInWithPassword({ email: dono.email, password: senha });
    const { data: lido } = await c.from("registo_acoes_equipe").select("id");
    expect(lido ?? []).toEqual([]);
    const { error: eIns } = await c.from("registo_acoes_equipe").insert({ autor_id: ids.dono, autor_nome: "x", acao: "anuncio_aprovado", alvo_tipo: "anuncio", alvo_rotulo: "x" });
    expect(eIns).not.toBeNull();
    const { error: eRpc } = await c.rpc("registar_acao_equipe", { p_autor: ids.dono, p_acao: "anuncio_aprovado", p_alvo_tipo: "anuncio", p_alvo_id: null, p_alvo_rotulo: "x", p_motivo: null });
    expect(eRpc).not.toBeNull();
  });

  for (const w of [390, 1280]) {
    test(`2. a ${w} px: a tela do registo, como no mockup`, async ({ browser }) => {
      const page = await entrarAdmin(browser, w);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Registo de acções");
      await expect(page.getByTestId("registo-contexto")).toHaveText("Cada decisão da equipe fica escrita, com quem a fez e quando. O registo não se edita nem se apaga.");
      const linhas = page.getByTestId("registo-linha").filter({ hasText: sufixo });
      await expect(linhas).toHaveCount(2);
      // A mais nova primeiro: a recusa veio depois da aprovação.
      await expect(linhas.nth(0).getByTestId("registo-titulo")).toHaveText("Documento recusado");
      await expect(linhas.nth(0).getByTestId("registo-detalhe")).toHaveText(new RegExp(`^Matrícula do imóvel ${sufixo} · por Dani Registo · hoje, \\d{1,2}h\\d{2} · motivo registado$`));
      await linhas.nth(0).getByText("motivo registado").click();
      await expect(linhas.nth(0).getByTestId("registo-motivo")).toHaveText("Matrícula ilegível");
      await expect(linhas.nth(1).getByTestId("registo-titulo")).toHaveText("Anúncio aprovado");
      await expect(linhas.nth(1).getByTestId("registo-detalhe")).toHaveText(new RegExp(`^Casa 3 quartos, Tibery ${sufixo} · por Dani Registo · hoje, \\d{1,2}h\\d{2}$`));
      await expect(linhas.nth(1).getByTestId("registo-motivo")).toHaveCount(0);
      await expect(page.getByTestId("registo-nota")).toHaveText("Este registo tem de existir antes de o piloto mexer em dinheiro. É a prova de quem mexeu no quê.");
      // Na tela não há botão de editar nem de apagar.
      await expect(page.getByTestId("central-registo").getByRole("button", { name: /editar|apagar|excluir/i })).toHaveCount(0);
      // ASSERÇÃO ALTERADA (Pista 4 no #4610, decisão do Gerente de 12/12): a Central segue o cabeçalho do mockup, não a
      // casca do admin. Cabeçalho branco com o logo, a pílula "Central da equipe" e o avatar EQ; "← Voltar" na tela;
      // sem a barra lateral verde, sem o hambúrguer, sem o "Equipe ▾" e sem o "‹ Voltar ao site".
      const cab = page.getByTestId("central-cabecalho");
      await expect(cab).toBeVisible();
      await expect(cab).toHaveCSS("background-color", "rgb(255, 255, 255)");
      await expect(cab.locator("[data-logo]")).toBeVisible();
      await expect(cab.getByTestId("central-pilula")).toHaveText("Central da equipe");
      await expect(cab.getByTestId("central-avatar")).toHaveText("EQ");
      await expect(page.getByTestId("central-voltar")).toHaveText("← Voltar");
      await expect(page.getByTestId("central-voltar")).toHaveAttribute("href", "/admin");
      await expect(page.getByTestId("barra-lateral")).toHaveCount(0);
      await expect(page.getByTestId("admin-abrir-menu")).toHaveCount(0);
      await expect(page.getByTestId("admin-nav-celular")).toHaveCount(0);
      await expect(page.getByText("Voltar ao site")).toHaveCount(0);
      await expect(page.getByText(/^Equipe$/)).toHaveCount(0);
      await page.screenshot({ path: `${SAIDA}/t2441-registo-${w}.png`, fullPage: true });
      // A barra do admin leva ao registo: o "← Voltar" abre o início do admin; lá, o item está no grupo "Equipe" da barra
      // (que só abre sozinho na tela atual; no celular, a barra abre pelo menu).
      await page.getByTestId("central-voltar").click();
      await page.waitForURL(/\/admin$/, { timeout: 30_000 });
      if (w !== 1280) await page.getByTestId("admin-abrir-menu").click();
      const barra = page.getByTestId("menu-cascata").filter({ visible: true });
      await barra.locator('[data-menu-grupo="admin-equipe"] > button').click();
      await expect(barra.locator('a[href="/admin/registo"]')).toHaveText("Registo de acções", { timeout: 30_000 });
      await page.context().close();
    });
  }

  test("3. quem não é admin não abre o registo (404)", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    const resp = await p.goto("/admin/registo", { waitUntil: "domcontentloaded" });
    expect(resp?.status()).toBe(404);
    await p.context().close();
  });
});
