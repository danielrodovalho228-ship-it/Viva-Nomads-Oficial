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
  criarImovelPronto,
  entrar,
  liberarLimiteLogin,
  liberarLimiteLoginIp,
  novaSenha,
  novoSufixo,
  publicarPeloEditor,
  statusDoImovel,
} from "../fixtures/laboratorio";

/*
  T2443 — Central da equipe, fatia 1b (mockup central-equipe-sequencia-completa, tela 2 "Revisão de anúncios", aprovado
  pelo Daniel em 12/12/2026) @central-f1b. "Quem enviou para revisão espera aqui. Aprovar põe o anúncio no ar. Devolver
  diz o motivo, e o dono corrige e reenvia."
   1. O banco: o dono não publica o anúncio novo pela API (a trava da Central), nem o insere já pausado ou publicado; não lê as revisões de outro dono; ninguém
      grava a revisão direto.
   2. O dono publica pelo editor: o anúncio fica "Enviado para revisão", rascunho (fora da busca), e Meus imóveis diz o mesmo.
   3. A 390 px, a Central devolve: sem motivo não é possível; com o motivo, a revisão fica devolvida e o registo de acções
      tem a linha com o motivo.
   4. O dono vê o motivo (Meus imóveis e editor) e reenvia.
   5. A 1280 px, a Central aprova: o anúncio vai ao ar e o registo tem a aprovação. O anúncio com o documento por rever
      aparece na fila com a nota, e não se aprova.
   6. Quem não é admin não abre a revisão (404).
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const admin = { email: `equipe.t2443.${sufixo}@lab.vivanomads.test`, nome: "Dani Revisão" };
const dono = { email: `dono.t2443.${sufixo}@lab.vivanomads.test`, nome: "Paulo Mendes", role: "owner" as const };
const outro = { email: `outro.t2443.${sufixo}@lab.vivanomads.test`, nome: "Outro Dono", role: "owner" as const };
const TITULO = `Casa 3 quartos, Tibery ${sufixo}`;
const TITULO_CONTORNO = `Studio do contorno, Centro ${sufixo}`;
const TITULO_DOC = `Apartamento 2 quartos, Centro ${sufixo}`;
const MOTIVO = "As fotos da cozinha estão escuras. Tire de dia, com a luz da janela.";
const ids: { admin?: string; dono?: string; outro?: string; imovel?: string; comDoc?: string } = {};
let segredoTotp = "";

async function entrarAdmin(browser: Browser, largura: number, destino: string): Promise<Page> {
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
    await page.waitForURL(/\/admin\/revisao-anuncios/, { timeout: 30_000 });
  }
  return page;
}

const revisoes = async (id: string) =>
  ((await adm().from("revisoes_anuncio").select("estado, motivo, decidido_por").eq("property_id", id).order("id")).data ?? []) as { estado: string; motivo: string | null; decidido_por: string | null }[];
const registoDe = async (id: string) =>
  ((await adm().from("registo_acoes_equipe").select("acao, alvo_rotulo, autor_nome, motivo").eq("alvo_id", id).order("id")).data ?? []) as { acao: string; alvo_rotulo: string; autor_nome: string; motivo: string | null }[];

test.describe("T2443 — Central, fatia 1b: a revisão de anúncios @central-f1b", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  test.beforeAll(async () => {
    ids.admin = await criarAdmin(admin.email, admin.nome, senha);
    ids.dono = await criarConta(dono, senha);
    ids.outro = await criarConta(outro, senha);
    await adm().from("profiles").update({ phone: "34999990000" }).eq("id", ids.dono);
    ids.imovel = await criarImovelPronto(ids.dono, TITULO);
    ids.comDoc = await criarImovelPronto(ids.dono, TITULO_DOC, { documentoPendente: dono.nome });
    const c = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    const { error: eLogin } = await c.auth.signInWithPassword({ email: admin.email, password: senha });
    if (eLogin) throw eLogin;
    const { data: fator, error: eEnroll } = await c.auth.mfa.enroll({ factorType: "totp", friendlyName: "t2443" });
    if (eEnroll) throw eEnroll;
    segredoTotp = fator!.totp.secret;
    const { data: desafio } = await c.auth.mfa.challenge({ factorId: fator!.id });
    const { error: eVer } = await c.auth.mfa.verify({ factorId: fator!.id, challengeId: desafio!.id, code: gerarCodigoTotp(segredoTotp) });
    if (eVer) throw eVer;
  });
  test.afterAll(async () => {
    await adm().from("properties").delete().eq("title", TITULO_CONTORNO);
    await apagarContas([ids.admin, ids.dono, ids.outro]);
  });

  test("1. o banco: o dono não publica o anúncio novo pela API; ninguém grava a revisão direto", async () => {
    const c = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    await c.auth.signInWithPassword({ email: dono.email, password: senha });
    const { error } = await c.from("properties").update({ status: "active" }).eq("id", ids.imovel!);
    expect(error?.message ?? "").toMatch(/aprovação da Central da Viva/);
    expect(await statusDoImovel(ids.imovel!)).toBe("draft");
    // Pista 3 (#4617, defeito 1): o dono inseria o anúncio já pausado "por ele" e depois reativava, sem a Central.
    // A sessão de pessoa só insere rascunho: pausado (com ou sem motivo) e publicado são recusados, e nada fica gravado.
    const base = {
      owner_id: ids.dono, title: TITULO_CONTORNO, description: "Imóvel de teste do laboratório: mobiliado, com home office e cozinha completa.",
      property_type: "Studio", address: "Centro", city: "Uberlândia", state: "MG", bedrooms: 1, bathrooms: 1, area_m2: 40,
      max_guests: 2, min_period_days: 30, max_period_days: 180, monthly_price: 3200,
    };
    for (const extra of [{ status: "paused", pausa_motivo: "dono" }, { status: "paused" }]) {
      const { error: eNovo } = await c.from("properties").insert({ ...base, ...extra });
      expect(eNovo?.message ?? "", JSON.stringify(extra)).toMatch(/aprovação da Central da Viva/);
    }
    // Já publicado, a porta do documento (0060) recusa antes da trava da Central: vale qualquer das duas.
    const { error: eAtivo } = await c.from("properties").insert({ ...base, status: "active" });
    expect(eAtivo?.message ?? "").toMatch(/aprovação da Central da Viva|Documentação do imóvel ainda não aprovada/);
    const { data: contornos } = await adm().from("properties").select("id, status").eq("title", TITULO_CONTORNO);
    expect(contornos ?? [], "nenhum anúncio novo fora do rascunho entrou pela sessão do dono").toEqual([]);
    const { error: eIns } = await c.from("revisoes_anuncio").insert({ property_id: ids.imovel, owner_id: ids.dono });
    expect(eIns, "o dono não grava a revisão").not.toBeNull();
    const { error: eRpc } = await c.rpc("enviar_anuncio_para_revisao", { p_property: ids.imovel, p_owner: ids.dono });
    expect(eRpc, "o dono não chama a função do servidor").not.toBeNull();
    const { error: eServ } = await adm().from("revisoes_anuncio").insert({ property_id: ids.imovel, owner_id: ids.dono });
    expect(eServ, "nem a chave de serviço grava direto: só pelas funções").not.toBeNull();
    // O anúncio com o documento por rever entra na fila pela função do servidor (o Publicar dele está travado pelo documento).
    const { error: eEnv } = await adm().rpc("enviar_anuncio_para_revisao", { p_property: ids.comDoc, p_owner: ids.dono });
    expect(eEnv).toBeNull();
    const o = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    await o.auth.signInWithPassword({ email: outro.email, password: senha });
    const { data: alheias } = await o.from("revisoes_anuncio").select("id").eq("property_id", ids.comDoc!);
    expect(alheias ?? [], "outro dono não lê as revisões deste").toEqual([]);
  });

  test("2. o dono publica pelo editor: 'Enviado para revisão', e o anúncio fica fora do ar", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    await page.setViewportSize({ width: 1280, height: 900 });
    await publicarPeloEditor(page, ids.imovel!);
    await expect(page.getByTestId("prontidao")).toHaveText("Enviado para revisão", { timeout: 30_000 });
    await expect(page.getByTestId("revisao-estado")).toContainText("A equipe da Viva confere o anúncio.");
    await expect(page.getByRole("button", { name: "Publicar", exact: true }), "à espera, não há Publicar").toHaveCount(0);
    await expect.poll(async () => (await revisoes(ids.imovel!)).map((r) => r.estado), { timeout: 20_000 }).toEqual(["aguardando"]);
    expect(await statusDoImovel(ids.imovel!)).toBe("draft");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
    // Os dois anúncios novos deste dono estão à espera (este e o do documento por rever, enviado no caso 1).
    await expect(page.getByTestId("cartao-revisao")).toHaveText(["Enviado para revisão", "Enviado para revisão"]);
    await page.screenshot({ path: `${SAIDA}/t2443-dono-enviado-390.png`, fullPage: true });
    await page.context().close();
  });

  test("3. a 390 px: a Central devolve — sem motivo não é possível; com motivo, fica no registo", async ({ browser }) => {
    const page = await entrarAdmin(browser, 390, `/admin/revisao-anuncios?id=${ids.imovel}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Revisão de anúncios");
    await expect(page.getByTestId("revisao-contexto")).toHaveText("Quem enviou para revisão espera aqui. Aprovar põe o anúncio no ar. Devolver diz o motivo, e o dono corrige e reenvia.");
    const ficha = page.getByTestId("revisao-ficha");
    await expect(ficha.getByTestId("revisao-titulo")).toContainText(TITULO);
    await expect(ficha.getByTestId("revisao-de")).toHaveText("Paulo Mendes, proprietário");
    await expect(ficha.getByTestId("revisao-enviado")).toHaveText(/^hoje às \d{1,2}h\d{2} · (agora mesmo|há \d+ minutos?)$/);
    await expect(ficha.getByTestId("revisao-documento")).toHaveText("aprovado");
    await expect(ficha.getByTestId("revisao-nota")).toHaveText("A decisão fica no registo de acções, com o seu nome e a hora. Devolver sem motivo não é possível.");
    await ficha.getByTestId("revisao-devolver").click();
    await ficha.getByTestId("revisao-confirmar-devolver").click();
    await expect(ficha.getByTestId("revisao-erro")).toHaveText("Escreva o motivo: o dono precisa de saber o que corrigir.");
    expect((await revisoes(ids.imovel!)).map((r) => r.estado), "sem motivo, nada mudou").toEqual(["aguardando"]);
    await page.screenshot({ path: `${SAIDA}/t2443-central-sem-motivo-390.png`, fullPage: true });
    await ficha.getByTestId("revisao-motivo-campo").fill(MOTIVO);
    await ficha.getByTestId("revisao-confirmar-devolver").click();
    // A ficha devolvida sai da fila e a página abre a próxima (ou a fila vazia): a confirmação vem do endereço e fica.
    await expect(page).toHaveURL(/\/admin\/revisao-anuncios\?feito=devolvido$/, { timeout: 20_000 });
    await expect(page.getByTestId("revisao-feito")).toHaveText("Devolvido: o dono vê o motivo no anúncio dele.");
    await expect.poll(async () => await revisoes(ids.imovel!), { timeout: 20_000 }).toEqual([{ estado: "devolvido", motivo: MOTIVO, decidido_por: ids.admin }]);
    expect(await statusDoImovel(ids.imovel!)).toBe("draft");
    expect(await registoDe(ids.imovel!)).toEqual([{ acao: "anuncio_devolvido", alvo_rotulo: TITULO, autor_nome: admin.nome, motivo: MOTIVO }]);
    await page.context().close();
  });

  test("4. o dono vê o motivo e reenvia", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    await page.goto("/dashboard/imoveis", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("cartao-revisao-motivo").filter({ hasText: MOTIVO })).toHaveText(`O que a equipe pediu: ${MOTIVO}`);
    await page.goto(`/dashboard/imoveis/${ids.imovel}/editar`, { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("revisao-estado")).toContainText("Devolvido pela Viva.");
    await expect(page.getByTestId("revisao-motivo")).toHaveText(`O que a equipe pediu: ${MOTIVO}`);
    await page.screenshot({ path: `${SAIDA}/t2443-dono-devolvido-1280.png`, fullPage: true });
    await publicarPeloEditor(page, ids.imovel!);
    await expect(page.getByTestId("prontidao")).toHaveText("Enviado para revisão", { timeout: 30_000 });
    await expect.poll(async () => (await revisoes(ids.imovel!)).map((r) => r.estado), { timeout: 20_000 }).toEqual(["devolvido", "aguardando"]);
    await page.context().close();
  });

  test("5. a 1280 px: a Central aprova e o anúncio vai ao ar; com o documento por rever, não se aprova", async ({ browser }) => {
    const page = await entrarAdmin(browser, 1280, `/admin/revisao-anuncios?id=${ids.imovel}`);
    await expect(page.locator('a[href="/admin/revisao-anuncios"]').first()).toBeVisible();
    // O outro anúncio deste dono espera na fila com a nota do documento.
    await expect(page.getByTestId("revisao-fila-item").filter({ hasText: TITULO_DOC })).toContainText(/(agora mesmo|há \d+ minutos?) · documento por rever/);
    const ficha = page.getByTestId("revisao-ficha");
    await expect(ficha.getByTestId("revisao-titulo")).toContainText(TITULO);
    await page.screenshot({ path: `${SAIDA}/t2443-central-ficha-1280.png`, fullPage: true });
    await ficha.getByTestId("revisao-aprovar").click();
    await expect(page).toHaveURL(/\/admin\/revisao-anuncios\?feito=aprovado$/, { timeout: 20_000 });
    await expect(page.getByTestId("revisao-feito")).toHaveText("Aprovado: o anúncio está no ar.");
    // A fila andou: o anúncio aprovado já não está na ficha; o outro deste dono, com o documento por rever, abre a seguir.
    await expect(page.getByTestId("revisao-ficha").getByTestId("revisao-titulo")).not.toContainText(TITULO);
    await expect.poll(() => statusDoImovel(ids.imovel!), { timeout: 20_000 }).toBe("active");
    expect((await revisoes(ids.imovel!)).map((r) => r.estado)).toEqual(["devolvido", "aprovado"]);
    expect((await registoDe(ids.imovel!)).map((r) => r.acao)).toEqual(["anuncio_devolvido", "anuncio_aprovado"]);
    const { data: draft } = await adm().from("properties").select("draft_data").eq("id", ids.imovel!).single();
    expect(draft?.draft_data, "no ar, o rascunho fica limpo (como o Publicar fazia)").toBeNull();

    await page.goto(`/admin/revisao-anuncios?id=${ids.comDoc}`, { waitUntil: "domcontentloaded" });
    const fichaDoc = page.getByTestId("revisao-ficha");
    await expect(fichaDoc.getByTestId("revisao-titulo")).toContainText(TITULO_DOC);
    await expect(fichaDoc.getByTestId("revisao-documento")).toHaveText("por rever");
    await expect(fichaDoc.getByTestId("revisao-sem-documento")).toBeVisible();
    await expect(fichaDoc.getByTestId("revisao-aprovar")).toBeDisabled();
    // E o banco recusa do mesmo jeito, se alguém tentar por fora da tela.
    const { error } = await adm().rpc("decidir_revisao_anuncio", { p_autor: ids.admin, p_property: ids.comDoc, p_decisao: "aprovar", p_motivo: null });
    expect(error?.message ?? "").toMatch(/Documentação do imóvel ainda não aprovada/);
    expect(await statusDoImovel(ids.comDoc!)).toBe("draft");
    await page.screenshot({ path: `${SAIDA}/t2443-central-documento-1280.png`, fullPage: true });
    // Sai da fila: devolvido com o motivo, para não ficar à espera depois do teste.
    const { error: eDev } = await adm().rpc("decidir_revisao_anuncio", { p_autor: ids.admin, p_property: ids.comDoc, p_decisao: "devolver", p_motivo: "Documento por rever (teste)." });
    expect(eDev).toBeNull();
    await page.context().close();
  });

  test("6. quem não é admin não abre a revisão (404)", async ({ browser }) => {
    const p = await entrar(browser, dono.email, senha);
    const resp = await p.goto("/admin/revisao-anuncios", { waitUntil: "domcontentloaded" });
    expect(resp?.status()).toBe(404);
    await p.context().close();
  });
});
