import { conversationId } from "../../../src/lib/messages/conversation-id";
import { test, expect, type Browser, type Page } from "@playwright/test";
import postgres from "postgres";
import {
  NO_LABORATORIO,
  adm,
  apagarContas,
  criarConta,
  criarImovelPronto,
  entrar,
  lerSaida,
  liberarLimiteCodigo,
  novaSenha,
  novoSufixo,
  pngDeTeste,
} from "../fixtures/laboratorio";

/*
  T2285 — E1349 D13 (ORDEM-DUET-1986; resposta-coordenador-05-12-apagar-conta.md §6): a jornada inteira no laboratório,
  com uma conta de morador e uma de dono, cada uma com um contrato encerrado.
    morador: Conta › Privacidade › Apagar minha conta → o contrato ativo impede (D2, com o link) → o contrato encerra →
      as listas → código errado recusa e nada muda (D1) → APAGAR + código certo → apagada; o e-mail final (D8); o perfil
      "Conta apagada"; a foto sai do Storage (D4); a conversa com contrato fica e a sem contrato some (D5); a outra parte
      da candidatura aberta recebe o aviso sem nome (D7); a senha e o código não chegam à conta antiga, e o código abre
      uma conta NOVA e vazia (D3).
    dono: o anúncio sem contrato some (página, perfil público e sitemap: D6); o anúncio com contrato fica guardado, fora
      da busca; o contrato fica.
  O banco é o do laboratório (descartável). Laboratório; não é prova ao vivo.
  Asserções alteradas (ORDEM-DUET-1992): os textos passam a pt-BR (pendências; o assunto "Sua conta foi apagada"); entra
  a confirmação à letra, a sessão local que acaba no sucesso (sem cookie da sessão, saída sem rede do E1319) e a lista
  dos arquivos pendentes vazia depois de concluir.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const SAIDA = "tests/laboratorio/saida";

async function emailsPara(email: string) {
  return (await lerSaida()).filter((l) => l.servico === "email" && l.para === email) as { assunto?: string; corpo?: string }[];
}

async function codigoNovo(email: string, antes: number): Promise<string> {
  await expect.poll(async () => (await emailsPara(email)).length, { timeout: 20_000 }).toBeGreaterThan(antes);
  const todos = await emailsPara(email);
  const codigo = (todos.at(-1)?.corpo ?? "").match(/(\d{6})/)?.[1] ?? "";
  expect(codigo, "o e-mail traz o código").toMatch(/^\d{6}$/);
  return codigo;
}

async function contratoEncerrado(propertyId: string, tenantId: string, status = "concluido"): Promise<string> {
  const { data, error } = await adm()
    .from("contratos")
    .insert({
      property_id: propertyId, tenant_id: tenantId, owner_plan: "essential", faixa: "media_estadia", prazo_total_dias: 60,
      aluguel_mensal: 3200, tamanho_bloco_meses: 2, comissao_percent: 0.12, comissao_valor: 768, qtd_ocupantes: 1,
      garantia: "caucao", status,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

/** Abre Conta › Privacidade e segue "Apagar minha conta". */
async function abrirApagar(page: Page): Promise<void> {
  await page.goto("/dashboard/conta/privacidade", { waitUntil: "domcontentloaded" });
  await page.getByRole("link", { name: "Apagar minha conta" }).click();
  await page.waitForURL(/\/dashboard\/conta\/apagar$/);
  await expect(page.getByTestId("apagar-conta")).toBeVisible({ timeout: 20_000 });
}

/** Pede o código, escreve APAGAR e o código, confirma. */
async function confirmar(page: Page, email: string, codigo?: string): Promise<void> {
  await liberarLimiteCodigo();
  const antes = (await emailsPara(email)).length;
  await page.getByTestId("apagar-enviar-codigo").click();
  const certo = await codigoNovo(email, antes);
  await page.getByTestId("apagar-palavra").fill("APAGAR");
  await page.getByTestId("apagar-codigo").fill(codigo ?? certo);
  await page.getByTestId("apagar-confirmar").click();
}

async function linha<T>(sql: string): Promise<T | undefined> {
  const db = postgres(DB, { max: 1, onnotice: () => undefined });
  try {
    return (await db.unsafe(sql))[0] as T | undefined;
  } finally {
    await db.end();
  }
}

async function entrarFalha(browser: Browser, email: string, senha: string): Promise<boolean> {
  const { data, error } = await adm().auth.signInWithPassword({ email, password: senha });
  void browser;
  return !!error && !data.session;
}

test.describe("T2285 — apagar a conta: a jornada inteira @E1349", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ mode: "serial", timeout: 240_000 });
  test.use({ storageState: { cookies: [], origins: [] }, actionTimeout: 15_000, navigationTimeout: 45_000 });

  const senha = novaSenha();
  const s = novoSufixo();
  const morador = { email: `morador.t2285.${s}@lab.vivanomads.test`, nome: "Morador Apagar", role: "tenant" as const };
  const dono = { email: `dono.t2285.${s}@lab.vivanomads.test`, nome: "Dono Apagar", role: "owner" as const };
  const terceiro = { email: `terceiro.t2285.${s}@lab.vivanomads.test`, nome: "Terceiro Dono", role: "owner" as const };
  const ids: Record<string, string> = {};
  const criadas: string[] = [];

  test.beforeAll(async () => {
    ids.morador = await criarConta(morador, senha);
    ids.dono = await criarConta(dono, senha);
    ids.terceiro = await criarConta(terceiro, senha);
    ids.outroMorador = await criarConta({ email: `outro.t2285.${s}@lab.vivanomads.test`, nome: "Outro Morador", role: "tenant" }, senha);
    criadas.push(ids.morador, ids.dono, ids.terceiro, ids.outroMorador);
    ids.imovelDono = await criarImovelPronto(ids.dono, "T2285 com contrato", { ativo: true });
    ids.imovelDonoSem = await criarImovelPronto(ids.dono, "T2285 sem contrato", { ativo: true });
    ids.imovelTerceiro = await criarImovelPronto(ids.terceiro, "T2285 do terceiro", { ativo: true });
    // O morador: contrato ATIVO com o dono (impede), conversa com o dono e com o terceiro, candidatura aberta ao terceiro,
    // foto de perfil no Storage.
    ids.contratoMorador = await contratoEncerrado(ids.imovelDono, ids.morador, "ativo");
    // O dono: um segundo contrato, já encerrado, com outro morador (no mesmo imóvel).
    ids.contratoDono = await contratoEncerrado(ids.imovelDono, ids.outroMorador);
    const conv = (a: string, b: string, p: string) => conversationId(a, b, p);
    await adm().from("messages").insert([
      { conversation_id: conv(ids.morador, ids.dono, ids.imovelDono), sender_id: ids.morador, receiver_id: ids.dono, property_id: ids.imovelDono, body: "Olá, sobre o contrato" },
      { conversation_id: conv(ids.morador, ids.dono, ids.imovelDono), sender_id: ids.dono, receiver_id: ids.morador, property_id: ids.imovelDono, body: "Combinado" },
      { conversation_id: conv(ids.morador, ids.terceiro, ids.imovelTerceiro), sender_id: ids.morador, receiver_id: ids.terceiro, property_id: ids.imovelTerceiro, body: "Ainda está disponível?" },
    ]);
    ids.conversaComContrato = conv(ids.morador, ids.dono, ids.imovelDono);
    ids.conversaSemContrato = conv(ids.morador, ids.terceiro, ids.imovelTerceiro);
    const { data: lead, error: eLead } = await adm()
      .from("leads")
      .insert({ property_id: ids.imovelTerceiro, owner_id: ids.terceiro, tenant_id: ids.morador, status: "new" })
      .select("id")
      .single();
    if (eLead) throw eLead;
    ids.lead = lead.id as string;
    const { error: eFoto } = await adm().storage.from("avatars").upload(`${ids.morador}/avatar.webp`, pngDeTeste(1, 64, 64), { upsert: true, contentType: "image/webp" });
    if (eFoto) throw eFoto;
    await adm().from("profiles").update({ avatar_url: `${ids.morador}/avatar.webp`, bio: "bio do morador" }).eq("id", ids.morador);
  });

  test.afterAll(async () => {
    await apagarContas(criadas);
  });

  test("morador: impede com o contrato ativo, recusa o código errado, apaga com o certo; o acesso acaba", async ({ browser }) => {
    const page = await entrar(browser, morador.email, senha);
    await abrirApagar(page);

    // D2: o contrato ativo impede, com o item e o link.
    const pend = page.getByTestId("apagar-pendencias");
    await expect(pend).toContainText("Ainda não é possível apagar sua conta: há coisas em andamento que precisam ser fechadas antes.");
    await expect(pend.getByRole("link")).toHaveAttribute("href", `/dashboard/contratos/${ids.contratoMorador}`);
    await expect(page.getByTestId("apagar-confirmar")).toHaveCount(0);
    await page.screenshot({ path: `${SAIDA}/t2285-impede-390.png`, fullPage: true });

    // O contrato encerra: as listas aparecem.
    await adm().from("contratos").update({ status: "concluido" }).eq("id", ids.contratoMorador);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("apagar-lista-apaga")).toBeVisible({ timeout: 20_000 });
    // Minha conta F5 (mockup tela 8): as travas ditas antes de apagar.
    await expect(page.getByTestId("apagar-antes")).toContainText("Antes de apagar");
    await expect(page.getByTestId("apagar-lista-fica")).toBeVisible();
    await expect(page.getByTestId("apagar-lista-guardado")).toBeVisible();
    await page.screenshot({ path: `${SAIDA}/t2285-listas-390.png`, fullPage: true });

    // D1: código errado recusa e nada muda.
    await confirmar(page, morador.email, "000000");
    await expect(page.getByTestId("apagar-erro")).toBeVisible({ timeout: 20_000 });
    expect((await linha<{ full_name: string }>(`select full_name from public.profiles where id = '${ids.morador}'`))?.full_name).toBe(morador.nome);

    // O código certo apaga.
    const antesFinal = (await emailsPara(morador.email)).filter((e) => /^Sua conta foi apagada( · Viva Nomads)?$/.test(e.assunto ?? "")).length;
    await confirmar(page, morador.email);
    await expect(page.getByTestId("apagar-feito")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("apagar-feito")).toContainText("Sua conta foi apagada.");
    await expect(page.getByTestId("apagar-feito")).toContainText("Enviamos um último e-mail com o que ficou guardado e por quanto tempo.");
    // Minha conta F5 (mockup tela 9): pode voltar com o mesmo e-mail.
    await expect(page.getByTestId("apagar-pode-voltar")).toHaveText("Se quiser voltar, pode criar uma conta nova com este e-mail. Ela começa vazia.");
    // ORDEM-DUET-1992 (decisão 2): a sessão deste navegador acabou no sucesso (sem cookie da sessão).
    expect((await page.context().cookies()).filter((c) => /^sb-.+-auth-token/.test(c.name)).map((c) => c.name)).toEqual([]);
    await page.screenshot({ path: `${SAIDA}/t2285-feito-390.png`, fullPage: true });

    const p = await linha<{ full_name: string; email: string | null; avatar_url: string | null; bio: string | null; apagada: boolean }>(
      `select full_name, email, avatar_url, bio, apagada_em is not null as apagada from public.profiles where id = '${ids.morador}'`,
    );
    expect(p).toEqual({ full_name: "Conta apagada", email: null, avatar_url: null, bio: null, apagada: true });
    // D8: o e-mail final saiu, com o que ficou guardado.
    const finais = (await emailsPara(morador.email)).filter((e) => /^Sua conta foi apagada( · Viva Nomads)?$/.test(e.assunto ?? ""));
    expect(finais.length).toBe(antesFinal + 1);
    expect(finais.at(-1)?.corpo ?? "").toMatch(/5 anos/);
    // D4: a foto saiu do Storage; o contrato ficou.
    const { data: lista } = await adm().storage.from("avatars").list(ids.morador);
    expect((lista ?? []).filter((o) => o.name === "avatar.webp")).toHaveLength(0);
    expect((await linha<{ n: number }>(`select count(*)::int as n from public.contratos where id = '${ids.contratoMorador}'`))?.n).toBe(1);
    // D5: a conversa com contrato fica; a sem contrato some.
    expect((await linha<{ n: number }>(`select count(*)::int as n from public.messages where conversation_id = '${ids.conversaComContrato}'`))?.n).toBe(2);
    expect((await linha<{ n: number }>(`select count(*)::int as n from public.messages where conversation_id = '${ids.conversaSemContrato}'`))?.n).toBe(0);
    // D7: o terceiro recebe o aviso, sem o nome.
    const aviso = await linha<{ titulo: string }>(`select titulo from public.avisos where usuario_id = '${ids.terceiro}' and evento = 'conversa_encerrada_conta_apagada'`);
    expect(aviso?.titulo).toBe("Esta conversa foi encerrada: a outra pessoa saiu da Viva Nomads.");
    expect(aviso?.titulo).not.toContain("Morador");
    // D10: a auditoria, sem dados pessoais.
    const aud = await linha<{ t: string }>(`select contagens::text as t from public.contas_apagadas where usuario_id = '${ids.morador}'`);
    expect(aud?.t ?? "").not.toMatch(/Morador|@|lab\.vivanomads/);
    // ORDEM-DUET-1992 (correção 1): concluído, a lista dos arquivos pendentes fica vazia.
    const pendentes = await linha<{ p: unknown }>(`select arquivos_pendentes as p from public.contas_apagadas where usuario_id = '${ids.morador}'`);
    // ORDEM-DUET-1993 (U11): o e-mail final saiu, por isso email_final é false (asserção alterada, declarada).
    expect(pendentes?.p).toEqual({ arquivos: [], fotos: [], email_final: false });

    // D3: a sessão acabou; a senha não entra; o código abre uma conta NOVA e vazia.
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    await expect(page).not.toHaveURL(/\/dashboard$/);
    expect(await entrarFalha(browser, morador.email, senha)).toBe(true);
    await liberarLimiteCodigo();
    const r = await fetch(`${process.env.TESTES_BASE_URL ?? "http://localhost:3123"}/api/auth/codigo`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: morador.email }),
    });
    expect(r.ok).toBe(true);
    const { data: us } = await adm().auth.admin.listUsers({ page: 1, perPage: 1000 });
    const nova = us.users.find((u) => u.email === morador.email);
    if (nova) {
      criadas.push(nova.id);
      expect(nova.id).not.toBe(ids.morador);
      expect((await linha<{ n: number }>(`select count(*)::int as n from public.contratos where tenant_id = '${nova.id}'`))?.n).toBe(0);
    }
    await page.context().close();
  });

  test("dono: o anúncio sem contrato some (página, perfil público, sitemap); o com contrato fica guardado", async ({ browser, request }) => {
    const page = await entrar(browser, dono.email, senha);
    await abrirApagar(page);
    await expect(page.getByTestId("apagar-lista-apaga")).toBeVisible({ timeout: 20_000 });
    await confirmar(page, dono.email);
    await expect(page.getByTestId("apagar-feito")).toBeVisible({ timeout: 30_000 });

    expect((await linha<{ n: number }>(`select count(*)::int as n from public.properties where id = '${ids.imovelDonoSem}'`))?.n).toBe(0);
    expect((await linha<{ status: string }>(`select status::text from public.properties where id = '${ids.imovelDono}'`))?.status).toBe("paused");
    expect((await linha<{ n: number }>(`select count(*)::int as n from public.contratos where id = '${ids.contratoDono}'`))?.n).toBe(1);
    // D6: página do anúncio, perfil público e sitemap.
    expect((await request.get(`/imoveis/${ids.imovelDonoSem}`)).status()).toBe(404);
    expect((await request.get(`/proprietario/${ids.dono}`)).status()).toBe(404);
    const mapa = await (await request.get("/sitemap.xml")).text();
    expect(mapa).not.toContain(ids.imovelDonoSem);
    expect(mapa).not.toContain(ids.imovelDono);
    await page.context().close();
  });
});
