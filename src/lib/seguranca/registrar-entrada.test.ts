/*
  Remordida da Pista 3 no #4720 — o alerta de aparelho novo nasce em TODA a entrada, não só no SIGNED_IN do navegador.
  A entrada com senha (/api/auth/entrar) grava a sessão no servidor; o registo corre lá, com o aparelho do PEDIDO (o
  user agent da sessão criada no servidor é o do servidor). Corre a rota REAL e o registo REAL (entrada-harness).
  Roda: node --test --experimental-strip-types src/lib/seguranca/registrar-entrada.test.ts
*/
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";

register(pathToFileURL("src/lib/seguranca/entrada-harness/loader.mjs"));

const g = globalThis as unknown as Record<string, unknown>;
const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const SESSAO = "0b6f2d3e-1a2b-4c5d-8e9f-0a1b2c3d4e5f";
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (payload: unknown) => `${b64({ alg: "HS256" })}.${b64(payload)}.assinatura`;

type Escrita = { tabela: string; dados: Record<string, unknown> };
function admin(o: { conhecidos?: string[]; erroLeitura?: boolean; alertaNovo?: boolean; lanca?: boolean } = {}) {
  const escritas: Escrita[] = [];
  return {
    escritas,
    from(tabela: string) {
      if (o.lanca) throw new Error("rede");
      return {
        select: () => ({ eq: async () => ({ data: o.erroLeitura ? null : (o.conhecidos ?? []).map((aparelho) => ({ aparelho })), error: o.erroLeitura ? { message: "x" } : null }) }),
        upsert: (dados: Record<string, unknown>) => {
          escritas.push({ tabela, dados });
          return {
            then: (ok: (v: unknown) => void) => ok({ error: null }),
            select: async () => ({ data: tabela === "alertas_aparelho" && o.alertaNovo !== false ? [{ id: "al1" }] : [], error: null }),
          };
        },
      };
    },
  };
}
const mod = async () => (await import("./registrar-entrada-servidor.ts")) as unknown as {
  sessaoIdDoToken(t: string | null | undefined): string | null;
  registrarEntradaDe(admin: unknown, o: { userId: string; email: string | null; sessaoId: string | null; userAgent: string | null }): Promise<{ ok: boolean; decisao?: string }>;
};

let erros: unknown[][] = [];
beforeEach(() => {
  g.__reEmails = [];
  g.__reAdmin = undefined;
  g.__reSessao = undefined;
  erros = [];
  console.error = (...a: unknown[]) => void (String(a[0]).startsWith("[entrada]") && erros.push(a));
});

test("RE-1 a sessão nova sai do token: session_id em UUID, senão nada", async () => {
  const m = await mod();
  assert.equal(m.sessaoIdDoToken(jwt({ sub: "u1", session_id: SESSAO })), SESSAO);
  assert.equal(m.sessaoIdDoToken(jwt({ sub: "u1" })), null);
  assert.equal(m.sessaoIdDoToken(jwt({ session_id: "nao-e-uuid" })), null);
  assert.equal(m.sessaoIdDoToken("lixo"), null);
  assert.equal(m.sessaoIdDoToken(null), null);
});

test("RE-2 o primeiro aparelho só fica guardado, pelo user agent do pedido; sem alerta nem e-mail", async () => {
  const m = await mod();
  const a = admin({ conhecidos: [] });
  const r = await m.registrarEntradaDe(a, { userId: "u1", email: "a@b.test", sessaoId: SESSAO, userAgent: IPHONE });
  assert.deepEqual(r, { ok: true, decisao: "primeiro" });
  assert.deepEqual(a.escritas.map((e) => [e.tabela, e.dados.aparelho]), [["aparelhos_conhecidos", "Safari no iPhone"]]);
  assert.equal((g.__reEmails as unknown[]).length, 0);
});

test("RE-3 aparelho novo: guarda, cria o alerta da sessão e manda o e-mail; a mesma sessão não alerta duas vezes", async () => {
  const m = await mod();
  const a = admin({ conhecidos: ["Chrome no Windows"] });
  const r = await m.registrarEntradaDe(a, { userId: "u1", email: "a@b.test", sessaoId: SESSAO, userAgent: IPHONE });
  assert.deepEqual(r, { ok: true, decisao: "novo" });
  const alerta = a.escritas.find((e) => e.tabela === "alertas_aparelho");
  assert.deepEqual(alerta?.dados, { user_id: "u1", sessao_id: SESSAO, aparelho: "Safari no iPhone" });
  const emails = g.__reEmails as { to: string; text: string }[];
  assert.equal(emails.length, 1);
  assert.equal(emails[0].to, "a@b.test");
  assert.match(emails[0].text, /Safari no iPhone/);
  await m.registrarEntradaDe(admin({ conhecidos: ["Chrome no Windows"], alertaNovo: false }), { userId: "u1", email: "a@b.test", sessaoId: SESSAO, userAgent: IPHONE });
  assert.equal(emails.length, 1, "o alerta já existia: sem segundo e-mail");
});

test("RE-4 aparelho conhecido: só atualiza, sem alerta", async () => {
  const m = await mod();
  const a = admin({ conhecidos: ["Safari no iPhone"] });
  assert.deepEqual(await m.registrarEntradaDe(a, { userId: "u1", email: "a@b.test", sessaoId: SESSAO, userAgent: IPHONE }), { ok: true, decisao: "conhecido" });
  assert.equal(a.escritas.filter((e) => e.tabela === "alertas_aparelho").length, 0);
  assert.equal((g.__reEmails as unknown[]).length, 0);
});

test("RE-5 sem cliente de serviço, sem sessão ou com a leitura falhada: nada gravado, e o erro registado", async () => {
  const m = await mod();
  assert.deepEqual(await m.registrarEntradaDe(null, { userId: "u1", email: null, sessaoId: SESSAO, userAgent: IPHONE }), { ok: false });
  const a = admin();
  assert.deepEqual(await m.registrarEntradaDe(a, { userId: "u1", email: null, sessaoId: null, userAgent: IPHONE }), { ok: false });
  assert.equal(a.escritas.length, 0);
  const b = admin({ erroLeitura: true });
  assert.deepEqual(await m.registrarEntradaDe(b, { userId: "u1", email: null, sessaoId: SESSAO, userAgent: IPHONE }), { ok: false });
  assert.equal(b.escritas.length, 0);
  assert.deepEqual(await m.registrarEntradaDe(admin({ lanca: true }), { userId: "u1", email: null, sessaoId: SESSAO, userAgent: IPHONE }), { ok: false });
  assert.equal(erros.length, 4);
});

function sessaoQueEntra(ok = true) {
  return {
    auth: {
      signInWithPassword: async () =>
        ok
          ? { data: { user: { id: "u1", email: "a@b.test", user_metadata: {} }, session: { access_token: jwt({ sub: "u1", session_id: SESSAO }) } }, error: null }
          : { data: { user: null, session: null }, error: { message: "Invalid login credentials" } },
    },
  };
}
const pedido = () =>
  new Request("http://x/api/auth/entrar", { method: "POST", headers: { "content-type": "application/json", "user-agent": IPHONE }, body: JSON.stringify({ email: "a@b.test", password: "senha-certa" }) });

test("RE-6 a rota REAL /api/auth/entrar regista a entrada com a sessão nova e o aparelho do pedido", async () => {
  const { POST } = (await import("../../app/api/auth/entrar/route.ts")) as unknown as { POST(r: Request): Promise<{ status: number; body: { ok: boolean } }> };
  const a = admin({ conhecidos: ["Chrome no Windows"] });
  g.__reAdmin = a;
  g.__reSessao = sessaoQueEntra();
  const r = await POST(pedido());
  assert.equal(r.status, 200);
  assert.equal(r.body.ok, true);
  assert.deepEqual(a.escritas.find((e) => e.tabela === "alertas_aparelho")?.dados, { user_id: "u1", sessao_id: SESSAO, aparelho: "Safari no iPhone" });
  assert.equal((g.__reEmails as unknown[]).length, 1, "o e-mail do aparelho novo sai na entrada com senha");
});

test("RE-7 a rota: senha errada não regista nada; um registo que falha nunca derruba a entrada", async () => {
  const { POST } = (await import("../../app/api/auth/entrar/route.ts")) as unknown as { POST(r: Request): Promise<{ status: number; body: { ok: boolean } }> };
  const a = admin();
  g.__reAdmin = a;
  g.__reSessao = sessaoQueEntra(false);
  assert.equal((await POST(pedido())).status, 401);
  assert.equal(a.escritas.length, 0);
  g.__reAdmin = admin({ lanca: true });
  g.__reSessao = sessaoQueEntra();
  const r = await POST(pedido());
  assert.equal(r.status, 200);
  assert.equal(r.body.ok, true);
});

test("RE-8 os outros caminhos: o social, o link e o código registam; o navegador usa o aparelho do pedido", () => {
  const cb = ler("src/app/auth/callback/route.ts");
  assert.match(cb, /const \{ data: troca, error \} = await supabase\.auth\.exchangeCodeForSession\(code\);/);
  assert.match(cb, /await registrarEntradaNoLogin\(\{ id: user\.id, email: user\.email \?\? null \}, troca\?\.session\?\.access_token, request\.headers\.get\("user-agent"\)\);\s*return NextResponse\.redirect\(new URL\(destinoDaVoltaSocial/);
  const cf = ler("src/app/auth/confirm/route.ts");
  assert.match(cf, /const \{ data: link, error \} = await supabase\.auth\.verifyOtp\(\{ type, token_hash \}\);/);
  assert.match(cf, /if \(link\?\.user\) await registrarEntradaNoLogin\(\{ id: link\.user\.id, email: link\.user\.email \?\? null \}, link\.session\?\.access_token, request\.headers\.get\("user-agent"\)\);/);
  const ac = ler("src/lib/data/aparelho-novo-actions.ts");
  assert.match(ac, /registrarEntradaDe\(createAdminClient\(\), \{ userId: quem\.id, email: quem\.email, sessaoId: atual\?\.id \?\? null, userAgent: \(await headers\(\)\)\.get\("user-agent"\) \}\)/);
  const lc = ler("src/components/auth/login-por-codigo.tsx");
  assert.match(lc, /await Promise\.race\(\[registrarEntrada\(\)\.catch\(\(\) => undefined\), new Promise\(\(fim\) => setTimeout\(fim, 3_000\)\)\]\);\s*seguirCom\(data\.user\);/);
});
