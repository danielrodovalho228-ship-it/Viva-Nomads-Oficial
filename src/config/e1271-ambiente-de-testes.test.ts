/*
  E1271 PR 3 (primeira peça) — o site de testes (ESPEC-E1271 v2, P3.2 e P3.3): o noindex fora de produção e as recusas
  do build. Produção fica igual, letra a letra (V6).
    V1  a simulação com VERCEL_ENV=production → recusa (já existia);
    V2  a simulação com o Supabase de produção → recusa;
    V3  a produção com o Supabase de testes → recusa;
    V4  um build de testes (o NEXT_PUBLIC_SITE_URL de testes) sem PRODUCAO_SUPABASE_HOST → recusa;
    V9  a simulação com o NEXT_PUBLIC_SITE_URL no domínio de produção → recusa;
    V10 o NEXT_PUBLIC_SITE_URL de testes sem CADASTRO_FECHADO=on ou sem INTEGRACOES_SIMULADAS=on → recusa;
    O1  no site de testes: a Apple ligada → recusa; o Google ligado só passa com o Supabase de testes (E1420, lista de
        permissão);
    V5/V6 o noindex (X-Robots-Tag em /:path* e o robots.txt fechado) num ambiente da Vercel que não é produção; em
    produção e no laboratório local, igual a hoje.
  Roda: node --test src/config/e1271-ambiente-de-testes.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { recusasDoBuild, SITE_TESTE, SUPABASE_TESTE_HOST, noindexGlobal } from "../../next.config.ts";
import { regrasDoRobots } from "../lib/seo/robots-regras.ts";

const PROD_HOST = "producao123.supabase.co";
const teste = {
  VERCEL_ENV: "preview",
  NEXT_PUBLIC_SITE_URL: SITE_TESTE,
  NEXT_PUBLIC_SUPABASE_URL: `https://${SUPABASE_TESTE_HOST}`,
  PRODUCAO_SUPABASE_HOST: PROD_HOST,
  INTEGRACOES_SIMULADAS: "on",
  CADASTRO_FECHADO: "on",
};
const producao = { VERCEL_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://vivanomads.com.br", NEXT_PUBLIC_SUPABASE_URL: `https://${PROD_HOST}` };
const laboratorio = { INTEGRACOES_SIMULADAS: "on", NEXT_PUBLIC_SITE_URL: "http://localhost:3123", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" };
const tem = (env: Record<string, string | undefined>, re: RegExp) => recusasDoBuild(env).some((m) => re.test(m));

test("os três ambientes certos passam: testes, produção e o laboratório local (e o build sem nada definido)", () => {
  assert.equal(SITE_TESTE, "https://teste.vivanomads.com.br");
  assert.deepEqual(recusasDoBuild(teste), []);
  assert.deepEqual(recusasDoBuild(producao), []);
  assert.deepEqual(recusasDoBuild(laboratorio), []);
  assert.deepEqual(recusasDoBuild({}), []);
  assert.deepEqual(recusasDoBuild({ VERCEL_ENV: "preview", NEXT_PUBLIC_SUPABASE_URL: `https://${PROD_HOST}` }), [], "uma prévia normal, sem simulação, continua igual");
});

test("V1 — a simulação com VERCEL_ENV=production", () => {
  assert.ok(tem({ ...producao, INTEGRACOES_SIMULADAS: "on" }, /INTEGRACOES_SIMULADAS/));
});

test("V2 — a simulação com o Supabase de produção", () => {
  assert.ok(tem({ ...teste, NEXT_PUBLIC_SUPABASE_URL: `https://${PROD_HOST}` }, /Supabase de produção/));
  assert.ok(tem({ ...teste, NEXT_PUBLIC_SUPABASE_URL: `https://${PROD_HOST.toUpperCase()}/` }, /Supabase de produção/), "o host compara sem maiúsculas");
});

test("V3 — a produção com o Supabase de testes", () => {
  assert.ok(tem({ ...producao, NEXT_PUBLIC_SUPABASE_URL: `https://${SUPABASE_TESTE_HOST}` }, /Supabase de testes/));
});

test("V4 — um build de testes sem PRODUCAO_SUPABASE_HOST", () => {
  assert.ok(tem({ ...teste, PRODUCAO_SUPABASE_HOST: "" }, /PRODUCAO_SUPABASE_HOST/));
  assert.ok(tem({ ...teste, PRODUCAO_SUPABASE_HOST: undefined }, /PRODUCAO_SUPABASE_HOST/));
});

test("V9 — a simulação com o NEXT_PUBLIC_SITE_URL no domínio de produção (também o www; e, na Vercel, o vazio, que cai no de produção)", () => {
  for (const site of ["https://vivanomads.com.br", "https://www.vivanomads.com.br/"]) {
    assert.ok(tem({ ...laboratorio, NEXT_PUBLIC_SITE_URL: site }, /domínio de produção/), site);
  }
  assert.ok(tem({ ...laboratorio, VERCEL_ENV: "preview", NEXT_PUBLIC_SITE_URL: undefined }, /domínio de produção/), "na Vercel, vazio = produção");
  assert.deepEqual(recusasDoBuild({ INTEGRACOES_SIMULADAS: "on" }), [], "fora da Vercel (unidade, lab local), vazio não conta");
});

test("V10 — o site de testes sem CADASTRO_FECHADO=on ou sem INTEGRACOES_SIMULADAS=on", () => {
  assert.ok(tem({ ...teste, CADASTRO_FECHADO: "" }, /CADASTRO_FECHADO/));
  assert.ok(tem({ ...teste, CADASTRO_FECHADO: "off" }, /CADASTRO_FECHADO/));
  assert.ok(tem({ ...teste, INTEGRACOES_SIMULADAS: "" }, /INTEGRACOES_SIMULADAS/));
  assert.ok(tem({ ...teste, NEXT_PUBLIC_SITE_URL: `${SITE_TESTE}/`, CADASTRO_FECHADO: "" }, /CADASTRO_FECHADO/), "com a barra no fim também");
});

test("o next.config recusa o build de verdade com as recusas (throw no topo)", () => {
  const cfg = readFileSync("next.config.ts", "utf8");
  assert.match(cfg, /const RECUSAS = recusasDoBuild\(process\.env\);\nif \(RECUSAS\.length\) throw new Error/);
});

test("V5/V6 — o noindex global só num ambiente da Vercel que não é produção", () => {
  assert.equal(noindexGlobal({ VERCEL_ENV: "preview" }), true);
  assert.equal(noindexGlobal({ VERCEL_ENV: "production" }), false);
  assert.equal(noindexGlobal({}), false, "o laboratório local (sem VERCEL_ENV) fica igual: as travas de SEO do lab continuam a valer");
  const cfg = readFileSync("next.config.ts", "utf8");
  assert.match(cfg, /\.\.\.\(noindexGlobal\(process\.env\) \? \[\{ source: "\/:path\*", headers: \[\{ key: "X-Robots-Tag", value: "noindex, nofollow" \}\] \}\] : \[\]\)/);
});

test("V5/V6 — o robots.txt fecha tudo fora de produção na Vercel; em produção e no lab, as regras de hoje", () => {
  const hoje = regrasDoRobots({ VERCEL_ENV: "production" });
  assert.ok(hoje.every((r) => r.allow === "/"), "produção: libera o site público");
  assert.deepEqual(regrasDoRobots({}), hoje, "o lab local: igual a produção");
  assert.deepEqual(regrasDoRobots({ VERCEL_ENV: "preview" }), [{ userAgent: "*", disallow: "/" }]);
  assert.match(readFileSync("src/app/robots.ts", "utf8"), /rules: regrasDoRobots\(process\.env\)/);
});

// A mordida da Pista 3 (head e799eafc4): N2b e R2b — o noindex e o robots não podem depender só de "preview".
test("F-N2b/R2b — qualquer VERCEL_ENV que não seja production (preview, development, um ambiente próprio) leva o noindex e o robots fechado", () => {
  for (const v of ["preview", "development", "teste"]) {
    assert.equal(noindexGlobal({ VERCEL_ENV: v }), true, v);
    assert.deepEqual(regrasDoRobots({ VERCEL_ENV: v }), [{ userAgent: "*", disallow: "/" }], v);
  }
});

// ORDEM-DUET 1529: a condição "na Vercel e fora de produção" é UMA, da família do emProducao; as duas superfícies lêem-na.
test("a condição de ambiente é única: noindexGlobal e regrasDoRobots usam foraDeProducaoNaVercel (integracoes.ts)", async () => {
  const { foraDeProducaoNaVercel, emProducao } = await import("../lib/integracoes.ts");
  for (const v of ["preview", "development", "teste"]) assert.equal(foraDeProducaoNaVercel({ VERCEL_ENV: v }), true, v);
  assert.equal(foraDeProducaoNaVercel({ VERCEL_ENV: "production" }), false);
  assert.equal(foraDeProducaoNaVercel({}), false);
  assert.match(readFileSync("src/lib/integracoes.ts", "utf8"), /export function foraDeProducaoNaVercel\(env: Record<string, string \| undefined> = process\.env\): boolean \{\s*return !!env\.VERCEL_ENV && !emProducao\(env\);\s*\}/);
  void emProducao;
  const cfg = readFileSync("next.config.ts", "utf8");
  const robots = readFileSync("src/lib/seo/robots-regras.ts", "utf8");
  assert.match(cfg, /import \{ foraDeProducaoNaVercel \} from "\.\/src\/lib\/integracoes\.ts";/);
  assert.match(cfg, /export function noindexGlobal\(env: Record<string, string \| undefined>\): boolean \{\s*return foraDeProducaoNaVercel\(env\);\s*\}/);
  assert.match(robots, /if \(foraDeProducaoNaVercel\(env\)\) return/);
  for (const [nome, t] of [["next.config.ts", cfg], ["robots-regras.ts", robots]]) assert.doesNotMatch(t, /VERCEL_ENV !== "production"/, `${nome}: sem cópia da condição`);
});

// A mordida da Pista 3 (até 4c985cc12): U3 — o robots nunca lê o VERCEL_ENV por si (qualquer grafia); só pela fonte única.
test("F-U3 — o ficheiro das regras do robots não lê VERCEL_ENV de forma nenhuma (sem comentários)", async () => {
  const { fonteSemComentarios } = await import("../lib/fonte-sem-comentarios.ts");
  assert.doesNotMatch(fonteSemComentarios(readFileSync("src/lib/seo/robots-regras.ts", "utf8")), /VERCEL_ENV/);
});

// E1271 PR 3 (peça 2, P3.6): a Apple fica desligada no site de testes.
// ASSERÇÃO ALTERADA (E1420, ORDEM-DUET-2388): o Google sai deste teste — o caso (a) abaixo passa a abri-lo no site de
// testes com o projeto de testes; a Apple continua recusada, com a mensagem verdadeira.
test("O1 — o site de testes com o login da Apple ligado: recusa", () => {
  assert.ok(tem({ ...teste, NEXT_PUBLIC_LOGIN_APPLE_ATIVO: "on" }, /Apple/));
  assert.ok(tem({ ...teste, NEXT_PUBLIC_LOGIN_APPLE_ATIVO: "on" }, /no site de testes, a Apple fica desligada/));
  assert.deepEqual(recusasDoBuild({ ...producao, NEXT_PUBLIC_LOGIN_APPLE_ATIVO: "on" }), [], "produção: a decisão é a de hoje");
});

/*
  E1420 (ORDEM-DUET-2388) — a O1 do Google por LISTA DE PERMISSÃO: só abre no site de testes quando o Supabase da
  construção é EXACTAMENTE o projeto de testes. Um mutante por caso (ver o PR).
    (a) endereço de testes + Supabase de testes + Google ligado → passa;
    (b) endereço de testes + Supabase de produção + Google ligado → recusa (e qualquer outro projeto que não seja o de
        testes: "não é produção" não chega);
    (c) endereço de produção → nada muda.
*/
const GOOGLE = { NEXT_PUBLIC_LOGIN_GOOGLE_ATIVO: "on" };
const recusaGoogle = (env: Record<string, string | undefined>) => recusasDoBuild(env).filter((m) => /Google/.test(m));

test("E1420 (a) — endereço de testes + Supabase de testes + Google ligado: o build passa", () => {
  assert.deepEqual(recusasDoBuild({ ...teste, ...GOOGLE }), []);
  assert.deepEqual(recusasDoBuild({ ...teste, ...GOOGLE, NEXT_PUBLIC_SUPABASE_URL: `https://${SUPABASE_TESTE_HOST.toUpperCase()}/` }), [], "o host lê-se sem caixa");
});

test("E1420 (b) — endereço de testes + Supabase de produção (ou outro qualquer) + Google ligado: recusa, com a mensagem verdadeira", () => {
  const MSG = "o site de testes com o login do Google ligado num projeto Supabase que não é o de testes (no site de testes, o Google só abre com o projeto de testes).";
  assert.deepEqual(recusaGoogle({ ...teste, ...GOOGLE, NEXT_PUBLIC_SUPABASE_URL: `https://${PROD_HOST}` }), [MSG]);
  // Lista de permissão, não de negação: um projeto que não é o de produção também é recusado.
  for (const url of ["https://outroprojeto99.supabase.co", `https://${SUPABASE_TESTE_HOST}.exemplo.com`, `https://x${SUPABASE_TESTE_HOST}`, "http://127.0.0.1:54321", "nao-e-url", undefined]) {
    assert.deepEqual(recusaGoogle({ ...teste, ...GOOGLE, NEXT_PUBLIC_SUPABASE_URL: url }), [MSG], String(url));
  }
  // A mensagem diz o que a guarda confere (o endereço e o projeto), nunca um cliente que o código não vê; e não imprime hosts.
  assert.doesNotMatch(MSG, /cliente/i);
  assert.ok(!MSG.includes(SUPABASE_TESTE_HOST) && !MSG.includes(PROD_HOST));
});

test("E1420 (c) — endereço de produção: nada muda (com ou sem o Google, com qualquer Supabase)", () => {
  assert.deepEqual(recusasDoBuild({ ...producao, ...GOOGLE }), []);
  assert.deepEqual(recusaGoogle({ ...producao, ...GOOGLE, NEXT_PUBLIC_SUPABASE_URL: `https://${SUPABASE_TESTE_HOST}` }), [], "a O1 só olha para o site de testes");
  assert.deepEqual(recusasDoBuild({ ...producao, ...GOOGLE, NEXT_PUBLIC_SUPABASE_URL: `https://${SUPABASE_TESTE_HOST}` }), ["a produção com o Supabase de testes."], "a V3 continua igual");
  assert.deepEqual(recusaGoogle({ VERCEL_ENV: "preview", ...GOOGLE, NEXT_PUBLIC_SUPABASE_URL: `https://${PROD_HOST}` }), [], "uma prévia normal");
  assert.deepEqual(recusaGoogle({ VERCEL_ENV: "production", ...GOOGLE }), [], "produção sem NEXT_PUBLIC_SITE_URL (o ápice)");
});

// Pista 3 (mordida do #4559, E1420): só "on" liga o Google — a chave com outro valor num projeto de fora não é
// recusada pela O1; e o caso (b) inteiro, sem filtro: a O1 dá UMA recusa, ao lado da V2 que já existia.
test("E1420 (Pista 3) — só a chave \"on\" conta: \"off\" ou vazia num projeto de fora não acende a O1", () => {
  for (const v of ["off", "", "ON", "1", "true"]) {
    assert.deepEqual(recusaGoogle({ ...teste, NEXT_PUBLIC_LOGIN_GOOGLE_ATIVO: v, NEXT_PUBLIC_SUPABASE_URL: `https://${PROD_HOST}` }), [], JSON.stringify(v));
  }
});

test("E1420 (Pista 3) — (b) sem filtro: a lista inteira é a V2 de antes e uma recusa do Google, nada mais", () => {
  const sem = recusasDoBuild({ ...teste, NEXT_PUBLIC_SUPABASE_URL: `https://${PROD_HOST}` });
  const com = recusasDoBuild({ ...teste, ...GOOGLE, NEXT_PUBLIC_SUPABASE_URL: `https://${PROD_HOST}` });
  assert.equal(com.length, sem.length + 1);
  assert.deepEqual(com.filter((m) => !sem.includes(m)), ["o site de testes com o login do Google ligado num projeto Supabase que não é o de testes (no site de testes, o Google só abre com o projeto de testes)."]);
});
