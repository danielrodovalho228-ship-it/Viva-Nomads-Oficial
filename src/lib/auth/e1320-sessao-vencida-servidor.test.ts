/* Roda: node --test src/lib/auth/e1320-sessao-vencida-servidor.test.ts
  E1320 (especificação fechada do coordenador, 04/12; ORDEM-DUET-1914) — as 24 horas impostas no SERVIDOR. Uma sessão
  com 24 horas ou mais desde a entrada é tratada pelo servidor como inexistente em todas as portas: o proxy, as ações do
  servidor e as rotas /api (o cliente único do servidor, lib/supabase/server.ts).
  A âncora é o PRIMEIRO fator do amr do token da própria sessão (não o last_sign_in_at, que uma entrada noutro aparelho
  rejuvenesce; não o segundo fator da equipe). Sem amr com hora → reserva no last_sign_in_at, com uma linha de
  diagnóstico; sem nenhuma das duas → vencida.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SESSAO_MAX_MS, ancoraDaSessao, passouDoLimite, relogioDoNavegadorVencido, saidaPorTempo, sessaoVencida } from "./sessao-vencida.ts";
import { claimsDoCookie, cookieDaSessao, cookiesDoVisitante } from "./sessao-do-cookie.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(join(process.cwd(), p), "utf8"));

const AGORA = Date.UTC(2026, 11, 5, 12, 0, 0);
const MIN = 60_000;
const H = 60 * MIN;
const seg = (ms: number) => Math.floor(ms / 1000);
const amr = (...entradas: [string, number][]) => ({ amr: entradas.map(([method, ms]) => ({ method, timestamp: seg(ms) })) });
const usuario = (ms: number | null) => ({ last_sign_in_at: ms === null ? null : new Date(ms).toISOString() });

// ── V1: a fronteira exata ───────────────────────────────────────────────────────
test("V1: com 23h59 a sessão é aceite; com 24h01 é recusada; às 24h00 em ponto já venceu (>=)", () => {
  assert.equal(SESSAO_MAX_MS, 24 * H);
  assert.equal(sessaoVencida(amr(["password", AGORA - (23 * H + 59 * MIN)]), null, AGORA), false, "23h59");
  assert.equal(sessaoVencida(amr(["password", AGORA - (24 * H + 1 * MIN)]), null, AGORA), true, "24h01");
  assert.equal(sessaoVencida(amr(["password", AGORA - 24 * H]), null, AGORA), true, "24h00 em ponto");
  assert.equal(passouDoLimite(AGORA - 24 * H, AGORA), true);
  assert.equal(passouDoLimite(AGORA - 24 * H + 1, AGORA), false, "1 ms antes da fronteira");
});

// ── V5: uma entrada noutro aparelho não salva a sessão antiga ───────────────────
test("V5: o last_sign_in_at mais novo (entrada noutro aparelho) não rejuvenesce uma sessão de 25 horas", () => {
  const c = amr(["password", AGORA - 25 * H]);
  assert.equal(sessaoVencida(c, usuario(AGORA - 1 * MIN), AGORA), true);
  assert.deepEqual(ancoraDaSessao(c, usuario(AGORA - 1 * MIN)), { inicio: seg(AGORA - 25 * H) * 1000, fonte: "amr" });
});

// ── V6: a equipe com o segundo fator ────────────────────────────────────────────
test("V6: com o segundo fator, o tempo conta do PRIMEIRO fator (o mais antigo), em qualquer ordem do amr", () => {
  assert.equal(sessaoVencida(amr(["password", AGORA - 25 * H], ["totp", AGORA - 5 * MIN]), null, AGORA), true);
  assert.equal(sessaoVencida(amr(["totp", AGORA - 5 * MIN], ["password", AGORA - 25 * H]), null, AGORA), true, "ordem inversa");
  assert.equal(sessaoVencida(amr(["password", AGORA - 2 * H], ["totp", AGORA - 5 * MIN]), null, AGORA), false);
});

// ── V7: sem amr → reserva; sem nada → vencida ──────────────────────────────────
test("V7: token sem amr com hora usa o last_sign_in_at como reserva; sem nenhuma das duas, a sessão vence", () => {
  for (const semAmr of [{}, { amr: [] }, { amr: ["password", "totp"] }, { amr: null }]) {
    assert.deepEqual(ancoraDaSessao(semAmr, usuario(AGORA - 2 * H)), { inicio: AGORA - 2 * H, fonte: "reserva" }, JSON.stringify(semAmr));
    assert.equal(sessaoVencida(semAmr, usuario(AGORA - 2 * H), AGORA), false, `reserva fresca ${JSON.stringify(semAmr)}`);
    assert.equal(sessaoVencida(semAmr, usuario(AGORA - 25 * H), AGORA), true, `reserva velha ${JSON.stringify(semAmr)}`);
    assert.equal(sessaoVencida(semAmr, null, AGORA), true, `sem nada ${JSON.stringify(semAmr)}`);
    assert.equal(sessaoVencida(semAmr, usuario(null), AGORA), true, `last_sign_in_at nulo ${JSON.stringify(semAmr)}`);
  }
  assert.equal(sessaoVencida(null, null, AGORA), true, "sem claims nem usuário");
  assert.equal(sessaoVencida({ amr: [{ method: "password", timestamp: "x" }] }, null, AGORA), true, "hora ilegível não conta");
  assert.deepEqual(ancoraDaSessao(null, null), { inicio: null, fonte: "nenhuma" });
});

// ── O vigia: mesma fronteira, a âncora dele fica (E1315) ────────────────────────
test("V8a: o vigia do navegador usa a MESMA fronteira (passouDoLimite); sem carimbo ele não sai (o E1315 inicia o relógio)", () => {
  assert.equal(relogioDoNavegadorVencido(AGORA - 24 * H, AGORA), true);
  assert.equal(relogioDoNavegadorVencido(AGORA - 24 * H + 1, AGORA), false);
  assert.equal(relogioDoNavegadorVencido(null, AGORA), false);
});

// ── O cookie da sessão (lido sem rede) ─────────────────────────────────────────
const b64url = (s: string) => Buffer.from(s, "utf8").toString("base64url");
function tokenCom(payload: object) {
  return `${b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64url(JSON.stringify(payload))}.assinatura`;
}
function cookieDeSessao(payload: object, pedacos = 1) {
  const valor = `base64-${b64url(JSON.stringify({ access_token: tokenCom(payload), refresh_token: "r", expires_at: 1 }))}`;
  if (pedacos === 1) return [{ name: "sb-127-auth-token", value: valor }];
  const t = Math.ceil(valor.length / pedacos);
  return Array.from({ length: pedacos }, (_, i) => ({ name: `sb-127-auth-token.${i}`, value: valor.slice(i * t, (i + 1) * t) }));
}

test("C1: claimsDoCookie lê o amr do token gravado pelo @supabase/ssr (base64-, inteiro ou em pedaços); sem cookie → null", () => {
  const p = amr(["password", AGORA - 25 * H]);
  assert.deepEqual(claimsDoCookie(cookieDeSessao(p))?.amr, p.amr);
  assert.deepEqual(claimsDoCookie([{ name: "outro", value: "1" }, ...cookieDeSessao(p, 3).reverse()])?.amr, p.amr, "pedaços fora de ordem");
  const cru = JSON.stringify({ access_token: tokenCom(p) });
  assert.deepEqual(claimsDoCookie([{ name: "sb-127-auth-token", value: cru }])?.amr, p.amr, "JSON sem base64-");
  assert.equal(claimsDoCookie([]), null);
  assert.equal(claimsDoCookie([{ name: "sb-127-auth-token", value: "lixo" }]), null, "ilegível → null, nunca lança");
  assert.equal(claimsDoCookie([{ name: "sb-127-auth-token-code-verifier", value: "x" }]), null, "o code-verifier não é a sessão");
});

test("C2: cookieDaSessao apanha o token e os pedaços (não o code-verifier); cookiesDoVisitante tira-os e deixa o resto", () => {
  for (const n of ["sb-127-auth-token", "sb-abc-auth-token.0", "sb-abc-auth-token.12"]) assert.equal(cookieDaSessao(n), true, n);
  for (const n of ["sb-abc-auth-token-code-verifier", "vn_admin_ativo", "vn_app", "sb-auth-token"]) assert.equal(cookieDaSessao(n), false, n);
  const todos = [...cookieDeSessao(amr(["password", AGORA]), 2), { name: "vn_tela", value: "estreita" }];
  assert.deepEqual(cookiesDoVisitante(todos), [{ name: "vn_tela", value: "estreita" }]);
});

// ── V4: o cliente único do servidor (ações e rotas /api) ───────────────────────
test("V4: o cliente do servidor (lib/supabase/server.ts) aplica sessaoVencida e, vencida, devolve um cliente de VISITANTE", () => {
  const f = ler("src/lib/supabase/server.ts");
  assert.match(f, /from "@\/lib\/auth\/sessao-vencida"/);
  assert.match(f, /from "@\/lib\/auth\/sessao-do-cookie"/);
  assert.match(f, /sessaoVencida\(claims, usuario, Date\.now\(\)\)/, "a mesma função, com a hora do pedido");
  // A decisão, à letra: só a sessão NÃO vencida devolve o cliente com a sessão; o resto do corpo é o caminho do visitante.
  const corpoCliente = f.slice(f.indexOf("export async function createClient"));
  const decisao = "  if (!sessaoVencida(claims, usuario, Date.now())) return cliente;\n";
  assert.equal(corpoCliente.split(decisao).length, 2, "a decisão aparece uma vez, sem condição a mais");
  const depois = corpoCliente.slice(corpoCliente.indexOf(decisao) + decisao.length);
  assert.doesNotMatch(depois, /return cliente;/, "depois da decisão não há volta ao cliente com sessão");
  assert.match(depois, /^[\s\S]*return clienteCom\(url, key, cookieStore, \(\) => cookiesDoVisitante\(cookieStore\.getAll\(\)\)\);\n\}\s*$/, "termina no cliente de visitante");
  assert.equal((corpoCliente.match(/return cliente;/g) ?? []).length, 3, "só as três saídas com sessão: sem cookie, Auth sem usuário, não vencida");
  assert.match(f, /cookiesDoVisitante\(cookieStore\.getAll\(\)\)/, "o cliente vencido lê os cookies SEM os da sessão");
  assert.match(f, /cookieStore\.delete\(/, "tenta tirar os cookies da sessão da resposta (ação/rota)");
  assert.match(f, /ancoraDaSessao\(claims, null\)\.fonte !== "amr"/, "só vai ao Auth buscar a reserva quando falta o amr");
  assert.match(f, /console\.warn\("\[E1320\]/, "a linha de diagnóstico da reserva");
});

// ── V2 + V3: o proxy ───────────────────────────────────────────────────────────
test("V2/V3: o proxy aplica sessaoVencida; vencida → signOut local (cookies saem) → protegida vai à entrada com o destino; pública segue como visitante", () => {
  const f = ler("src/proxy.ts");
  assert.match(f, /import \{[^}]*\bsessaoVencida\b[^}]*\} from "@\/lib\/auth\/sessao-vencida"/);
  const i = f.indexOf("sessaoVencida(claimsDoCookie(request.cookies.getAll()), user, Date.now())");
  assert.ok(i > 0, "a mesma função, com as claims do cookie e o usuário conferido");
  const bloco = f.slice(i, f.indexOf("const isAdminRoute", i));
  assert.match(bloco, /await supabase\.auth\.signOut\(\{ scope: "local" \}\)/, "os cookies saem na própria resposta");
  assert.match(bloco, /saidaPorTempo\(\{ protegida: true, pathname, search: request\.nextUrl\.search \}\)\.navegar/, "o mesmo destino do vigia: /auth?expired=1&redirect=");
  assert.match(bloco, /comCookies\(NextResponse\.redirect\(/, "o redirecionamento leva a limpeza dos cookies");
  assert.match(bloco, /user = null/, "numa página pública a pessoa segue como visitante");
  assert.ok(i < f.indexOf("if (isProtected && !user)"), "antes da guarda: a sessão vencida é um 'sem sessão' para o resto do proxy");
  assert.match(f, /let \{\s*data: \{ user \},\s*\}/, "user reatribuível");
  // A saída pública que não consulta o Auth (marketing) também tira os cookies vencidos — sem rede, só com o amr.
  const mk = f.indexOf("if (isMarketingPath(pathname) && !isInternalPath(pathname))");
  const trecho = f.slice(mk, f.indexOf("const supaUrl", mk));
  assert.match(trecho, /semSessaoVencida\(request, NextResponse\.next\(\)\)/);
  assert.equal(saidaPorTempo({ protegida: true, pathname: "/dashboard/conta", search: "?aba=1" }).navegar, "/auth?expired=1&redirect=%2Fdashboard%2Fconta%3Faba%3D1");
});

// ── V8: uma constante, uma fronteira ───────────────────────────────────────────
test("V8: proxy, cliente do servidor e vigia leem a mesma constante e a mesma função; a fronteira existe num sítio só", () => {
  const modulo = ler("src/lib/auth/sessao-vencida.ts");
  assert.equal((modulo.match(/SESSAO_MAX_MS\b/g) ?? []).length >= 2, true);
  assert.equal((modulo.match(/>= SESSAO_MAX_MS/g) ?? []).length, 1, "a comparação vive só em passouDoLimite");
  assert.doesNotMatch(modulo, /> SESSAO_MAX_MS/, "sem o > antigo");
  const vigia = ler("src/components/auth-provider.tsx");
  assert.match(vigia, /from "@\/lib\/auth\/sessao-vencida"/);
  assert.match(vigia, /relogioDoNavegadorVencido\(s\.sessionStartedAt, Date\.now\(\)\)/);
  assert.doesNotMatch(vigia, /SESSAO_MAX_MS|24 \* 60 \* 60/, "o vigia não tem número próprio");
  for (const p of ["src/proxy.ts", "src/lib/supabase/server.ts"]) {
    const f = ler(p);
    assert.match(f, /sessaoVencida\(/, p);
    assert.doesNotMatch(f, /SESSAO_MAX_MS|24 \* 60 \* 60 \* 1000|86_?400_?000/, `${p}: sem número próprio`);
  }
  // relogioDoNavegadorVencido e sessaoVencida passam ambos por passouDoLimite.
  assert.match(modulo, /export function relogioDoNavegadorVencido[^{]*\{[^}]*passouDoLimite\(/);
  assert.match(modulo, /export function sessaoVencida[^{]*\{[\s\S]*?passouDoLimite\(/);
});

// ── V10–V12: o caminho de recurso dos cookies (delta da mordida, ORDEM-DUET-1928: M14 e M19) ────────────────────────
/** Uma resposta de mentira: regista os cookies que a resposta manda apagar. */
function resposta() {
  const apagados: string[] = [];
  return { apagados, cookies: { delete: (nome: string) => void apagados.push(nome) } };
}
const PEDIDO = [
  { name: "sb-abc-auth-token.0", value: "a" },
  { name: "sb-abc-auth-token.1", value: "b" },
  { name: "sb-abc-auth-token-code-verifier", value: "cv" },
  { name: "vn-tela", value: "x" },
];

test("V10 (M19): apagarCookiesDaSessao tira da resposta TODOS os cookies da sessão (inteiro e pedaços) e só esses", async () => {
  const { apagarCookiesDaSessao } = await import("./sessao-do-cookie.ts");
  const r = resposta();
  assert.equal(apagarCookiesDaSessao(PEDIDO, r), r, "devolve a mesma resposta");
  assert.deepEqual(r.apagados, ["sb-abc-auth-token.0", "sb-abc-auth-token.1"]);
  const inteiro = resposta();
  apagarCookiesDaSessao([{ name: "sb-abc-auth-token", value: "a" }], inteiro);
  assert.deepEqual(inteiro.apagados, ["sb-abc-auth-token"]);
});

test("V11 (M14): falhando a saída no Auth, os cookies da sessão saem pelo caminho manual; sem falha, a resposta fica", async () => {
  const { limparSeASaidaFalhou } = await import("./sessao-do-cookie.ts");
  const falhou = resposta();
  assert.equal(limparSeASaidaFalhou(new TypeError("Failed to fetch"), PEDIDO, falhou), falhou);
  assert.deepEqual(falhou.apagados, ["sb-abc-auth-token.0", "sb-abc-auth-token.1"], "a saída falhou: apaga à mão");
  const ok = resposta();
  limparSeASaidaFalhou(null, PEDIDO, ok);
  assert.deepEqual(ok.apagados, [], "a saída limpou: o signOut já mandou apagar (comCookies)");
});

test("V12: o proxy usa o caminho de recurso nos três sítios (protegida, pública consultada, marketing) — sem cópia própria", () => {
  const f = ler("src/proxy.ts");
  assert.match(f, /import \{[^}]*\bapagarCookiesDaSessao\b[^}]*\blimparSeASaidaFalhou\b[^}]*\} from "@\/lib\/auth\/sessao-do-cookie"|import \{[^}]*\blimparSeASaidaFalhou\b[^}]*\bapagarCookiesDaSessao\b[^}]*\} from "@\/lib\/auth\/sessao-do-cookie"/);
  assert.doesNotMatch(f, /function apagarCookiesDaSessao/, "sem cópia local");
  assert.doesNotMatch(f, /resposta\.cookies\.delete\(c\.name\)/, "o apagar vive no módulo");
  const i = f.indexOf("sessaoVencida(claimsDoCookie(request.cookies.getAll()), user, Date.now())");
  const bloco = f.slice(i, f.indexOf("const isAdminRoute", i));
  assert.match(bloco, /const \{ error: erroSaida \} = await supabase\.auth\.signOut\(\{ scope: "local" \}\);/);
  assert.match(bloco, /return limparSeASaidaFalhou\(erroSaida, request\.cookies\.getAll\(\), comCookies\(NextResponse\.redirect\(/, "protegida");
  assert.match(bloco, /limparSeASaidaFalhou\(erroSaida, request\.cookies\.getAll\(\), ponto\.resposta\(\)\);/, "pública");
  assert.match(f, /function semSessaoVencida[\s\S]*?return apagarCookiesDaSessao\(request\.cookies\.getAll\(\), resposta\);/, "marketing");
});
