import { test, expect, type BrowserContext } from "@playwright/test";
import { createClient, type Session } from "@supabase/supabase-js";
import postgres from "postgres";
import { CHAVE_ANON, NO_LABORATORIO, URL_SUPABASE, apagarContas, criarConta, entrarNaPagina, liberarLimiteLogin, liberarLimiteLoginIp, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2379 (era T2377; renumerada pela Pista 3: o PR 4529 também traz uma t2377 e a junção falha a trava "nenhum número de spec E2E (t100+) se repete") — ORDEM-DUET-2312 (linha Minha conta): a prova EXECUTADA da sessão de 24 horas no laboratório, com o limite do
  próprio Auth (o timebox de 24 h, ligado em produção e no banco de testes) e com o que a pessoa vê quando volta.
   A0  controlo: uma sessão fresca renova no Auth;
   A1  o Auth recusa renovar uma sessão aberta há 25 horas (código session_expired) — o limite está ligado;
   B1  a pessoa entra, fecha a página e volta "no dia seguinte" à Minha conta (sessão e fator com 25 horas, o token de
       acesso já vencido, como acontece de facto): vai à entrada com o aviso das 24 h e o destino guardado, sem cookie
       da sessão; entra de novo e volta à Minha conta.
   B2  o mesmo dia seguinte, mas a uma página pública que passa pelo portão do proxy (/pedidos/novo; a inicial é de
       marketing e nem consulta o Auth): segue nela como visitante, sem ir à entrada.
  O relógio: o banco (auth.sessions e auth.mfa_amr_claims recuados 25 horas) e o expires_at do cookie no passado (o
  cliente do servidor tem de renovar, como quem volta depois de 1 hora). A saída com a aba aberta (o vigia de 24 h)
  já está provada no T2266 (S3, a mesma Minha conta). Só no laboratório (banco local).
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const conta = { email: `sessao.t2379.${sufixo}@lab.vivanomads.test`, nome: "Rita Sessao Dia Seguinte", role: "tenant" as const };
const ids: (string | undefined)[] = [];
const AVISO = "Sua sessão de 24h expirou. Entre novamente para continuar.";
const MINHA_CONTA = "/dashboard/conta/perfil?aba=dados";
// Pública e fora do marketing: passa pelo getUser do proxy (E1315: /pedidos/novo não é protegida).
const PUBLICA = "/pedidos/novo";
const PREFIXO = "base64-";

const claims = (token: string) => JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));

function cliente() {
  return createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function entrar(): Promise<Session> {
  await liberarLimiteLogin(conta.email);
  await liberarLimiteLoginIp();
  const { data, error } = await cliente().auth.signInWithPassword({ email: conta.email, password: senha });
  expect(error, "entrou").toBeNull();
  return data.session!;
}

/** Recua 25 horas a abertura DESTA sessão no Auth (auth.sessions) e, se pedido, a hora do seu fator (o amr do token). */
async function envelhecer(sessionId: string, tambemOFator: boolean): Promise<void> {
  const sql = postgres(process.env.LAB_DB_URL!, { max: 1, onnotice: () => undefined });
  try {
    const s = await sql`update auth.sessions set created_at = now() - interval '25 hours', updated_at = now() - interval '25 hours' where id = ${sessionId} returning id`;
    expect(s.length, "a sessão existe no Auth").toBe(1);
    if (tambemOFator) {
      const f = await sql`update auth.mfa_amr_claims set created_at = now() - interval '25 hours', updated_at = now() - interval '25 hours' where session_id = ${sessionId} returning id`;
      expect(f.length, "a sessão tem fator gravado").toBeGreaterThan(0);
    }
  } finally {
    await sql.end();
  }
}

/** Os cookies da sessão do @supabase/ssr ("sb-…-auth-token", inteiro ou em pedaços .0/.1). */
async function cookiesDaSessao(ctx: BrowserContext) {
  return (await ctx.cookies()).filter((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name));
}

/** O token de acesso fica vencido no cookie (expires_at no passado): a próxima leitura no servidor tem de renovar. */
async function tokenDeAcessoVencido(ctx: BrowserContext): Promise<string> {
  const atuais = await cookiesDaSessao(ctx);
  expect(atuais.length, "a sessão abriu no navegador (há cookie)").toBeGreaterThan(0);
  const ordem = (n: string) => Number(/\.(\d+)$/.exec(n)?.[1] ?? -1);
  const ordenados = [...atuais].sort((a, b) => ordem(a.name) - ordem(b.name));
  const nome = ordenados[0].name.replace(/\.\d+$/, "");
  const valor = ordenados.map((c) => c.value).join("");
  expect(valor.startsWith(PREFIXO), "o cookie no formato do @supabase/ssr").toBe(true);
  const sessao = JSON.parse(Buffer.from(valor.slice(PREFIXO.length), "base64url").toString("utf8")) as Session;
  sessao.expires_at = Math.floor(Date.now() / 1000) - 3600;
  const novo = `${PREFIXO}${Buffer.from(JSON.stringify(sessao), "utf8").toString("base64url")}`;
  const base = ordenados[0];
  await ctx.clearCookies({ name: /^sb-.+-auth-token(\.\d+)?$/ });
  const pedacos: { name: string; value: string }[] =
    novo.length <= 3180 ? [{ name: nome, value: novo }] : Array.from({ length: Math.ceil(novo.length / 3000) }, (_, i) => ({ name: `${nome}.${i}`, value: novo.slice(i * 3000, (i + 1) * 3000) }));
  await ctx.addCookies(pedacos.map((p) => ({ ...p, domain: base.domain, path: base.path, sameSite: base.sameSite, secure: base.secure, httpOnly: base.httpOnly, expires: base.expires })));
  return claims(sessao.access_token).session_id as string;
}

test.describe("T2379 — Minha conta: a sessão de 24 horas vence no Auth e, quem volta, vê a entrada com o aviso", () => {
  test.skip(!NO_LABORATORIO || !process.env.LAB_DB_URL, "Só no laboratório (banco local).");
  test.describe.configure({ mode: "serial", timeout: 150_000 });

  test.beforeAll(async () => {
    ids.push(await criarConta(conta, senha));
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  test("A0 controlo: uma sessão fresca renova no Auth", async () => {
    const s = await entrar();
    const { data, error } = await cliente().auth.refreshSession({ refresh_token: s.refresh_token });
    expect(error, "renovou").toBeNull();
    expect(data.session?.access_token, "token novo").toBeTruthy();
  });

  test("A1: o Auth recusa renovar a sessão aberta há 25 horas (session_expired)", async () => {
    const s = await entrar();
    await envelhecer(claims(s.access_token).session_id, false);
    const { data, error } = await cliente().auth.refreshSession({ refresh_token: s.refresh_token });
    expect(data.session, "o Auth não devolve sessão nova").toBeNull();
    expect(error, "o Auth recusa a renovação").not.toBeNull();
    expect(error?.code, "o motivo é o limite da sessão").toBe("session_expired");
  });

  test("B1: volta no dia seguinte à Minha conta → entrada com o aviso das 24 h e o destino; entra e volta à Minha conta", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await entrarNaPagina(page, conta.email, senha);
    await page.goto(MINHA_CONTA, { waitUntil: "domcontentloaded" });
    await expect(page, "com a sessão viva, a Minha conta abre").toHaveURL(/\/dashboard\/conta\/perfil/);
    await page.close();

    // O dia seguinte: a sessão e o seu fator com 25 horas no Auth; o token de acesso no cookie já vencido.
    const sessionId = await tokenDeAcessoVencido(ctx);
    await envelhecer(sessionId, true);

    const volta = await ctx.newPage();
    await volta.goto(MINHA_CONTA, { waitUntil: "domcontentloaded" });
    await volta.waitForURL(/\/auth\?/, { timeout: 15_000 });
    const url = new URL(volta.url());
    expect(url.searchParams.get("expired"), "a entrada sabe que a sessão venceu").toBe("1");
    expect(url.searchParams.get("redirect"), "o destino guardado").toBe(MINHA_CONTA);
    await expect(volta.getByText(AVISO), "a pessoa vê o aviso das 24 h").toBeVisible({ timeout: 15_000 });
    await expect.poll(async () => (await cookiesDaSessao(ctx)).length, { message: "o cookie da sessão saiu", timeout: 15_000 }).toBe(0);

    // Entra de novo e volta à Minha conta.
    await liberarLimiteLogin(conta.email);
    await liberarLimiteLoginIp();
    const campoEmail = volta.locator('input[name="email"], input[type="email"]').first();
    const campoSenha = volta.locator('input[name="password"], input[type="password"]').first();
    await volta.goto(`/auth?senha=1&redirect=${encodeURIComponent(MINHA_CONTA)}`, { waitUntil: "domcontentloaded" });
    await volta.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    await expect(async () => {
      if (/\/dashboard/.test(new URL(volta.url()).pathname)) return;
      if ((await campoEmail.inputValue({ timeout: 5_000 })) !== conta.email) await campoEmail.fill(conta.email, { timeout: 5_000 });
      if ((await campoSenha.inputValue({ timeout: 5_000 })) !== senha) await campoSenha.fill(senha, { timeout: 5_000 });
      await volta.locator("form").getByRole("button", { name: /^entrar$/i }).click({ timeout: 5_000 });
      await volta.waitForURL(/\/dashboard/, { timeout: 15_000 });
    }).toPass({ timeout: 50_000 });
    await expect(volta, "volta à Minha conta").toHaveURL(/\/dashboard\/conta\/perfil\?aba=dados/, { timeout: 15_000 });
    expect((await cookiesDaSessao(ctx)).length, "sessão nova aberta").toBeGreaterThan(0);
    await ctx.close();
  });

  // Pista 3 (mordida da ORDEM-2319): a saída das 24 h é só das áreas protegidas. Quem volta no dia seguinte a uma página
  // pública segue nela como visitante (o mesmo do E1320), sem ser levado à entrada. Sem este caso, o portão novo do
  // proxy podia perder o "isProtected" e mandar uma página pública para /auth?expired=1 sem nenhuma trava ficar vermelha.
  test("B2: volta no dia seguinte a uma página pública (o formulário do pedido) → segue nela como visitante, sem ir à entrada", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await entrarNaPagina(page, conta.email, senha);
    await page.goto(MINHA_CONTA, { waitUntil: "domcontentloaded" });
    await expect(page, "com a sessão viva, a Minha conta abre").toHaveURL(/\/dashboard\/conta\/perfil/);
    await page.close();

    const sessionId = await tokenDeAcessoVencido(ctx);
    await envelhecer(sessionId, true);

    const volta = await ctx.newPage();
    const resposta = await volta.goto(PUBLICA, { waitUntil: "domcontentloaded" });
    expect(resposta?.status(), "a página pública responde").toBeLessThan(400);
    await volta.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    const url = new URL(volta.url());
    expect(url.pathname, "segue na página pública").toBe(PUBLICA);
    expect(url.searchParams.get("expired"), "sem a entrada das 24 h").toBeNull();
    await ctx.close();
  });
});
