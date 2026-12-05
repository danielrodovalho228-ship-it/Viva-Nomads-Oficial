import { test, expect, request as pedidos, type APIRequestContext } from "@playwright/test";
import { createClient, type Session } from "@supabase/supabase-js";
import postgres from "postgres";
import { CHAVE_ANON, NO_LABORATORIO, URL_SUPABASE, apagarContas, criarConta, liberarLimiteLogin, liberarLimiteLoginIp, novaSenha, novoSufixo } from "../fixtures/laboratorio";

/*
  T2272 — E1320 V9 (especificação fechada do coordenador, 04/12; ORDEM-DUET-1914), com relógio no BANCO: um cookie de
  sessão com 25 horas, SEM nenhum JavaScript a correr (pedido direto, sem navegador), é recusado numa rota protegida e
  numa /api. O relógio: a hora do primeiro fator da sessão (auth.mfa_amr_claims, de onde o Auth tira o amr do token) é
  recuada 25 horas e o token é renovado — o token novo traz o amr antigo, como uma sessão aberta ontem.
  Controlo: um cookie de sessão fresca, no mesmo formato, abre as mesmas duas portas (prova que o cookie é válido e que a
  recusa vem só da idade). Corre na main ANTES da correção, para provar que morde. Só no laboratório.
*/
const senha = novaSenha();
const sufixo = novoSufixo();
const conta = { email: `sessao.t2272.${sufixo}@lab.vivanomads.test`, nome: "Rui Sessao Antiga", role: "tenant" as const };
const ids: (string | undefined)[] = [];
const BASE = process.env.TESTES_BASE_URL ?? "http://localhost:3123";
const NOME_COOKIE = `sb-${new URL(URL_SUPABASE ?? "http://127.0.0.1").hostname.split(".")[0]}-auth-token`;
const H = 3600;

/** O cookie que o @supabase/ssr grava: "base64-" + base64url(JSON da sessão), em pedaços .0/.1 quando grande. */
function cabecalhoDoCookie(s: Session): string {
  const valor = `base64-${Buffer.from(JSON.stringify(s), "utf8").toString("base64url")}`;
  if (valor.length <= 3180) return `${NOME_COOKIE}=${valor}`;
  const pedacos: string[] = [];
  for (let i = 0; i * 3000 < valor.length; i++) pedacos.push(`${NOME_COOKIE}.${i}=${valor.slice(i * 3000, (i + 1) * 3000)}`);
  return pedacos.join("; ");
}
const claims = (s: Session) => JSON.parse(Buffer.from(s.access_token.split(".")[1], "base64url").toString("utf8"));
const primeiroFator = (s: Session) => Math.min(...(claims(s).amr as { timestamp: number }[]).map((e) => e.timestamp));

async function entrar(): Promise<Session> {
  await liberarLimiteLogin(conta.email);
  await liberarLimiteLoginIp();
  const cli = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await cli.auth.signInWithPassword({ email: conta.email, password: senha });
  expect(error, "entrou").toBeNull();
  return data.session!;
}

/** Recua 25 horas a hora dos fatores DESTA sessão e renova o token: o token novo traz o amr de ontem. */
async function envelhecer(s: Session): Promise<Session> {
  const sql = postgres(process.env.LAB_DB_URL!, { max: 1, onnotice: () => undefined });
  try {
    const n = await sql`update auth.mfa_amr_claims set created_at = now() - interval '25 hours', updated_at = now() - interval '25 hours' where session_id = ${claims(s).session_id} returning id`;
    expect(n.length, "a sessão tem fator gravado").toBeGreaterThan(0);
  } finally {
    await sql.end();
  }
  const cli = createClient(URL_SUPABASE!, CHAVE_ANON!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await cli.auth.refreshSession({ refresh_token: s.refresh_token });
  expect(error, "renovou").toBeNull();
  return data.session!;
}

async function portas(cookie: string): Promise<{ painel: { status: number; local: string; setCookie: string }; api: number; ctx: APIRequestContext }> {
  const ctx = await pedidos.newContext({ baseURL: BASE, extraHTTPHeaders: { cookie } });
  const p = await ctx.get("/dashboard/conta/perfil?aba=dados", { maxRedirects: 0 });
  const setCookie = p.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie").map((h) => h.value).join("\n");
  const a = await ctx.get("/api/conta/meus-dados", { maxRedirects: 0 });
  return { painel: { status: p.status(), local: p.headers()["location"] ?? "", setCookie }, api: a.status(), ctx };
}

test.describe("T2272 — E1320 V9: o cookie de 25 horas, sem JavaScript, é recusado no servidor", () => {
  test.skip(!NO_LABORATORIO || !process.env.LAB_DB_URL, "Só no laboratório (banco local).");
  test.describe.configure({ mode: "serial", timeout: 120_000 });

  test.beforeAll(async () => {
    ids.push(await criarConta(conta, senha));
  });
  test.afterAll(async () => {
    await apagarContas(ids);
  });

  test("controlo: o cookie de uma sessão fresca abre o painel e a /api", async () => {
    const s = await entrar();
    expect(Date.now() / 1000 - primeiroFator(s), "o fator é de agora").toBeLessThan(10 * 60);
    const { painel, api, ctx } = await portas(cabecalhoDoCookie(s));
    expect(painel.local, "não foi mandado à entrada").not.toMatch(/\/auth/);
    expect(painel.status, "o painel abre").toBe(200);
    expect(api, "a /api responde com a sessão").toBe(200);
    await ctx.dispose();
  });

  test("V9: o cookie com 25 horas é recusado na rota protegida (entrada com o destino, cookies fora) e na /api (401)", async () => {
    const velha = await envelhecer(await entrar());
    const idade = Date.now() / 1000 - primeiroFator(velha);
    expect(idade, "o token renovado traz o primeiro fator de há 25 horas").toBeGreaterThan(25 * H - 10 * 60);
    expect(idade).toBeLessThan(25 * H + 10 * 60);
    const { painel, api, ctx } = await portas(cabecalhoDoCookie(velha));
    expect(painel.status, "a rota protegida redireciona").toBeGreaterThanOrEqual(300);
    expect(painel.status).toBeLessThan(400);
    const destino = new URL(painel.local, BASE);
    expect(destino.pathname).toBe("/auth");
    expect(destino.searchParams.get("expired")).toBe("1");
    expect(destino.searchParams.get("redirect"), "o destino guardado").toBe("/dashboard/conta/perfil?aba=dados");
    expect(painel.setCookie, "os cookies da sessão saem na própria resposta").toMatch(new RegExp(`${NOME_COOKIE}[^=]*=;[^\\n]*(Max-Age=0|Expires=Thu, 01 Jan 1970)`, "i"));
    expect(api, "a /api responde como sem sessão").toBe(401);
    await ctx.dispose();
  });

  test("V9b (delta M19): numa página PÚBLICA, o cookie com 25 horas volta apagado na própria resposta (a página serve-se a um visitante)", async () => {
    const velha = await envelhecer(await entrar());
    const ctx = await pedidos.newContext({ baseURL: BASE, extraHTTPHeaders: { cookie: cabecalhoDoCookie(velha) } });
    try {
      const r = await ctx.get("/", { maxRedirects: 0 });
      expect(r.status(), "a página pública abre").toBe(200);
      const setCookie = r.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie").map((h) => h.value).join("\n");
      expect(setCookie, "os cookies da sessão saem na resposta da página pública").toMatch(new RegExp(`${NOME_COOKIE}[^=]*=;[^\\n]*(Max-Age=0|Expires=Thu, 01 Jan 1970)`, "i"));
    } finally {
      await ctx.dispose();
    }
  });
});
