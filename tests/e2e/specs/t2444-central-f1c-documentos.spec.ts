import { test, expect, type Browser, type Page } from "@playwright/test";
import { randomBytes } from "node:crypto";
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
  T2444 — Central da equipe, fatia 1c (mockup central-equipe-sequencia-completa, tela 3 "Documentos", aprovado pelo Daniel
  em 12/12/2026) @central-f1c. "Enquanto o documento está “em análise”, o anúncio fica “Enviado para revisão” e não entra
  na busca. Sem documento, não se envia a proposta." / "Aprovar liberta o anúncio para a revisão final. Recusar diz ao dono
  o que corrigir, na tela do anúncio dele."
   1. O banco: o dono não decide o documento; autor que não é admin e recusa sem motivo não passam (e o documento não muda).
   2. O dono com o documento em análise envia o anúncio novo pelo editor: "Enviado para revisão", rascunho (fora da busca).
   3. A 390 px, a Central recusa o documento com o motivo: fica recusado e o registo de acções tem a linha com o motivo.
   4. O dono lê a recusa com o motivo na tela do anúncio dele.
   5. A 1280 px, a Central aprova o documento reenviado (registo), e a revisão final do anúncio libera o Aprovar.
*/
const SAIDA = "tests/laboratorio/saida";
const senha = novaSenha();
const sufixo = novoSufixo();
const admin = { email: `equipe.t2444.${sufixo}@lab.vivanomads.test`, nome: "Dani Documentos" };
const dono = { email: `dono.t2444.${sufixo}@lab.vivanomads.test`, nome: "Paulo Mendes", role: "owner" as const };
const TITULO = `Apartamento 2 quartos, Centro ${sufixo}`;
const MOTIVO = "Documento ilegível ou incompleto";
const ids: { admin?: string; dono?: string; imovel?: string } = {};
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

type LinhaDoc = { id: string; document_status: string; document_review_reason: string | null; document_reviewed_by: string | null };
const docsDoImovel = async (id: string) =>
  ((await adm().from("qualification_checklists").select("id, document_status, document_review_reason, document_reviewed_by").eq("property_id", id).order("created_at")).data ?? []) as LinhaDoc[];
const registoDoDono = async (qualIds: string[]) =>
  ((await adm().from("registo_acoes_equipe").select("acao, alvo_tipo, alvo_rotulo, autor_nome, motivo").in("alvo_id", qualIds).order("id")).data ?? []) as { acao: string; alvo_tipo: string; alvo_rotulo: string; autor_nome: string; motivo: string | null }[];

async function reenviarDocumento(ownerId: string, propertyId: string) {
  // Como o envio da tela deixa: um arquivo novo e a linha "em análise".
  const caminho = `${ownerId}/${randomBytes(6).toString("hex")}.png`;
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  const { error: eUp } = await adm().storage.from("property-docs").upload(caminho, png, { contentType: "image/png" });
  if (eUp) throw eUp;
  const { error } = await adm().from("qualification_checklists").insert({
    owner_id: ownerId,
    property_id: propertyId,
    document_path: caminho,
    document_status: "pending",
    document_hash_sha256: randomBytes(32).toString("hex"),
    document_uploaded_at: new Date().toISOString(),
    formulario: { versao: 1, elig: { titularDocumento: dono.nome } },
  });
  if (error) throw error;
}

test.describe("T2444 — Central, fatia 1c: documentos por rever @central-f1c", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.use({ actionTimeout: 15_000, navigationTimeout: 30_000 });

  test.beforeAll(async () => {
    ids.admin = await criarAdmin(admin.email, admin.nome, senha);
    ids.dono = await criarConta(dono, senha);
    await adm().from("profiles").update({ phone: "34999990000" }).eq("id", ids.dono);
    ids.imovel = await criarImovelPronto(ids.dono, TITULO, { documentoPendente: dono.nome });
    const c = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    const { error: eLogin } = await c.auth.signInWithPassword({ email: admin.email, password: senha });
    if (eLogin) throw eLogin;
    const { data: fator, error: eEnroll } = await c.auth.mfa.enroll({ factorType: "totp", friendlyName: "t2444" });
    if (eEnroll) throw eEnroll;
    segredoTotp = fator!.totp.secret;
    const { data: desafio } = await c.auth.mfa.challenge({ factorId: fator!.id });
    const { error: eVer } = await c.auth.mfa.verify({ factorId: fator!.id, challengeId: desafio!.id, code: gerarCodigoTotp(segredoTotp) });
    if (eVer) throw eVer;
  });
  test.afterAll(async () => {
    await apagarContas([ids.admin, ids.dono]);
  });

  test("1. o banco: o dono não decide; sem admin ou sem motivo, o documento não muda", async () => {
    const [doc] = await docsDoImovel(ids.imovel!);
    expect(doc.document_status).toBe("pending");
    const c = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false } });
    await c.auth.signInWithPassword({ email: dono.email, password: senha });
    const { error: eDono } = await c.rpc("decidir_documento", { p_autor: ids.dono, p_qual: doc.id, p_aprovado: true, p_motivo: null });
    expect(eDono, "o dono não chama a função do servidor").not.toBeNull();
    const { error: eAutor } = await adm().rpc("decidir_documento", { p_autor: ids.dono, p_qual: doc.id, p_aprovado: true, p_motivo: null });
    expect(eAutor?.message ?? "").toMatch(/Ninguém revisa o próprio documento|tem de ser admin/);
    const { error: eSem } = await adm().rpc("decidir_documento", { p_autor: ids.admin, p_qual: doc.id, p_aprovado: false, p_motivo: null });
    expect(eSem, "recusa sem motivo: o registo recusa").not.toBeNull();
    expect((await docsDoImovel(ids.imovel!)).map((d) => d.document_status)).toEqual(["pending"]);
    expect(await registoDoDono([doc.id])).toEqual([]);
  });

  test("2. o dono com o documento em análise envia o anúncio novo: 'Enviado para revisão'", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`/dashboard/imoveis/${ids.imovel}/editar`, { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("documento-em-analise")).toHaveText(
      "Documento do imóvel: em análise pela equipe — pode enviar; o anúncio vai ao ar quando a Viva aprovar o documento."
    );
    await expect(page.locator("main"), "o documento em análise não está no que falta").not.toContainText(/Falta para publicar:[^\n]*Documento do imóvel/);
    // publicarPeloEditor responde às perguntas, aceita o termo de IA e confere que o Publicar liga (com o documento em análise).
    await publicarPeloEditor(page, ids.imovel!);
    await expect(page.getByTestId("prontidao")).toHaveText("Enviado para revisão", { timeout: 30_000 });
    await expect
      .poll(async () => ((await adm().from("revisoes_anuncio").select("estado").eq("property_id", ids.imovel!)).data ?? []).map((r) => r.estado), { timeout: 20_000 })
      .toEqual(["aguardando"]);
    expect(await statusDoImovel(ids.imovel!), "fora da busca até a Central aprovar").toBe("draft");
    await page.screenshot({ path: `${SAIDA}/t2444-dono-enviado-em-analise-1280.png`, fullPage: true });
    await page.context().close();
  });

  test("3. a 390 px: a Central recusa o documento com o motivo, e fica no registo", async ({ browser }) => {
    const page = await entrarAdmin(browser, 390, "/admin/documentos", /\/admin\/documentos/);
    await expect(page.getByTestId("documentos-central-envio")).toHaveText(
      "Enquanto o documento está “em análise”, o anúncio fica “Enviado para revisão” e não entra na busca. Sem documento, não se envia a proposta."
    );
    await expect(page.getByTestId("documentos-central-decisao")).toHaveText(
      "Aprovar liberta o anúncio para a revisão final. Recusar diz ao dono o que corrigir, na tela do anúncio dele."
    );
    const cartao = page.locator(`[data-testid="doc-card"][data-imovel="${TITULO}"]`);
    await expect(cartao).toBeVisible({ timeout: 30_000 });
    await cartao.getByRole("button", { name: /Recusar/i }).click();
    await cartao.getByRole("combobox").selectOption("ilegivel");
    await page.screenshot({ path: `${SAIDA}/t2444-central-recusar-390.png`, fullPage: true });
    await cartao.getByRole("button", { name: /Confirmar recusa/i }).click();
    await expect.poll(async () => (await docsDoImovel(ids.imovel!)).map((d) => [d.document_status, d.document_review_reason, d.document_reviewed_by]), { timeout: 20_000 }).toEqual([["rejected", MOTIVO, ids.admin]]);
    const [doc] = await docsDoImovel(ids.imovel!);
    expect(await registoDoDono([doc.id])).toEqual([{ acao: "documento_recusado", alvo_tipo: "documento", alvo_rotulo: `Documento · ${TITULO}`, autor_nome: admin.nome, motivo: MOTIVO }]);
    await page.context().close();
  });

  test("4. o dono lê a recusa com o motivo, na tela do anúncio dele", async ({ browser }) => {
    const page = await entrar(browser, dono.email, senha);
    await page.goto(`/dashboard/imoveis/${ids.imovel}/editar`, { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("documento-recusado")).toHaveText(`A Viva recusou o documento: ${MOTIVO}. Envie outro documento para o anúncio seguir para a revisão.`);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${SAIDA}/t2444-dono-recusa-390.png`, fullPage: true });
    await page.context().close();
  });

  test("5. a 1280 px: a Central aprova o documento reenviado e a revisão final libera o Aprovar", async ({ browser }) => {
    await reenviarDocumento(ids.dono!, ids.imovel!);
    const page = await entrarAdmin(browser, 1280, "/admin/documentos", /\/admin\/documentos/);
    const cartao = page.locator(`[data-testid="doc-card"][data-imovel="${TITULO}"]`);
    await expect(cartao).toBeVisible({ timeout: 30_000 });
    const checks = cartao.locator('input[type="checkbox"]');
    const n = await checks.count();
    for (let i = 0; i < n; i++) await checks.nth(i).check();
    await cartao.getByRole("button", { name: /Aprovar/i }).click();
    await expect.poll(async () => (await docsDoImovel(ids.imovel!)).map((d) => d.document_status), { timeout: 20_000 }).toEqual(["rejected", "approved"]);
    const docs = await docsDoImovel(ids.imovel!);
    expect((await registoDoDono(docs.map((d) => d.id))).map((r) => [r.acao, r.autor_nome])).toEqual([
      ["documento_recusado", admin.nome],
      ["documento_aprovado", admin.nome],
    ]);
    await page.goto(`/admin/revisao-anuncios?id=${ids.imovel}`, { waitUntil: "domcontentloaded" });
    const ficha = page.getByTestId("revisao-ficha");
    await expect(ficha.getByTestId("revisao-documento")).toHaveText("aprovado");
    await expect(ficha.getByTestId("revisao-aprovar")).toBeEnabled();
    await page.screenshot({ path: `${SAIDA}/t2444-central-revisao-final-1280.png`, fullPage: true });
    await ficha.getByTestId("revisao-aprovar").click();
    // A ficha aprovada sai da fila e a página abre a próxima: a confirmação vem do endereço (1b) e fica.
    await expect(page).toHaveURL(/\/admin\/revisao-anuncios\?feito=aprovado$/, { timeout: 20_000 });
    await expect(page.getByTestId("revisao-feito")).toHaveText("Aprovado: o anúncio está no ar.");
    await expect.poll(() => statusDoImovel(ids.imovel!), { timeout: 20_000 }).toBe("active");
    await page.context().close();
  });
});
