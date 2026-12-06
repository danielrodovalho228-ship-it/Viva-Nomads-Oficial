/*
  Fecho da Pista 3 (mordida do PR 4304, E1281, cabeça 1fddf2ba1): as duas CLIs EXECUTADAS (spawnSync), com um fetch
  falso por --import (tests/teste/fecho-4304-rede-falsa.mjs) e um gh falso no PATH — sem rede. Antes, só o caminho "falta
  o token" corria; o desvio lido, a leitura recusada, o teto de 1 por hora e a vigia da parede só eram lidos no código.
  F-C1..C5: a deriva de produção — o desvio dá a linha CRÍTICA e sai 1; o certo sai 0; a recusa da API sai 1 sem imprimir
  o token; sem a variável de produção não cai no projeto de testes nem faz pedidos; o token de produção é o de produção (e sem ele não se usa o de testes).
  F-T1..T3: o teto — com uma falha de produção na última hora, a linha cala-se mas a corrida sai vermelha; sem conseguir
  ler as corridas, ou sem GH_TOKEN, alerta.
  F-P1..P4: a parede — 200 e o redirecionamento para fora da Vercel saem 1 (CRÍTICO); o 302 de hoje para a Vercel sai 0;
  a rede caída sai 1; o pedido é anónimo, sem seguir o redirecionamento, ao endereço do ambiente de testes.
  Roda: node --test tests/teste/fecho-4304.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { SITE_TESTE } from "../../scripts/teste/rotinas.mjs";
import { PASSO_PRODUCAO } from "../../scripts/teste/deriva-codigo.mjs";

const TOKEN_PROD = "token-de-producao-falso-e1281", TOKEN_TESTE = "token-de-testes-falso-e1281";
type Pedido = { url: string; metodo: string; redirect: string | null; cabecalhos: string[]; auth: string | null };

function corre(script: string, args: string[], cenario: unknown, env: Record<string, string> = {}, gh?: string) {
  const d = mkdtempSync(join(tmpdir(), "f4304-"));
  writeFileSync(join(d, "c.json"), JSON.stringify(cenario));
  writeFileSync(join(d, "p.jsonl"), "");
  if (gh) { writeFileSync(join(d, "gh"), gh); chmodSync(join(d, "gh"), 0o755); }
  const r = spawnSync(process.execPath, ["--import", "./tests/teste/fecho-4304-rede-falsa.mjs", script, ...args], {
    env: { PATH: gh ? `${d}:${process.env.PATH}` : process.env.PATH ?? "", HOME: process.env.HOME ?? "", REDE_FALSA: join(d, "c.json"), REDE_PEDIDOS: join(d, "p.jsonl"), ...env } as unknown as NodeJS.ProcessEnv,
    encoding: "utf8",
    timeout: 30000,
  });
  const pedidos = readFileSync(join(d, "p.jsonl"), "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as Pedido);
  return { ...r, saida: r.stdout + r.stderr, pedidos };
}
const PROD = { PRODUCAO_SUPABASE_HOST: "prodref123.supabase.co", SUPABASE_ACCESS_TOKEN: TOKEN_PROD, TESTE_SUPABASE_URL: "https://testref456.supabase.co", TESTE_SUPABASE_ACCESS_TOKEN: TOKEN_TESTE };
const deriva = (cenario: unknown, env: Record<string, string> = {}, gh?: string) => corre("scripts/teste/deriva-codigo.mjs", ["producao"], cenario, { ...PROD, ...env }, gh);

test("F-C1/C5: produção com 8 — a linha CRÍTICA, sai 1; um só GET à config de produção, com o token de produção", () => {
  const r = deriva({ status: 200, corpo: { mailer_otp_length: 8 } });
  assert.equal(r.status, 1, r.saida);
  assert.match(r.stdout, /::error title=CRÍTICO — código de acesso em produção::.*8/);
  assert.deepEqual(r.pedidos.map((p) => [p.metodo, p.url, p.auth]), [["GET", "https://api.supabase.com/v1/projects/prodref123/config/auth", `Bearer ${TOKEN_PROD}`]]);
  assert.ok(!r.saida.includes(TOKEN_PROD) && !r.saida.includes(TOKEN_TESTE), "nenhum token na saída");
});

test("F-C2: produção com 6 — sai 0", () => {
  const r = deriva({ status: 200, corpo: { mailer_otp_length: 6 } });
  assert.equal(r.status, 0, r.saida);
  assert.match(r.stdout, /✓ o código de acesso em produção tem 6 dígitos/);
});

test("F-C3: a API recusa (403) — sai 1 e nomeia a recusa, sem imprimir o token", () => {
  const r = deriva({ status: 403, corpo: { message: "forbidden" } });
  assert.equal(r.status, 1, r.saida);
  assert.match(r.stdout, /recusou a leitura \(403\)/);
  assert.ok(!r.saida.includes(TOKEN_PROD));
});

test("F-C4: sem a variável de produção, nomeia-a e não faz pedido nenhum (nunca cai no projeto de testes)", () => {
  const r = deriva({ status: 200, corpo: { mailer_otp_length: 6 } }, { PRODUCAO_SUPABASE_HOST: "" });
  assert.equal(r.status, 1, r.saida);
  assert.match(r.stdout, /PRODUCAO_SUPABASE_HOST/);
  assert.deepEqual(r.pedidos, []);
});

test("F-C6: sem o token de produção (mesmo havendo o de testes), nomeia-o e não faz pedido nenhum", () => {
  const r = deriva({ status: 200, corpo: { mailer_otp_length: 6 } }, { SUPABASE_ACCESS_TOKEN: "" });
  assert.equal(r.status, 1, r.saida);
  assert.match(r.stdout, /falta SUPABASE_ACCESS_TOKEN/);
  assert.deepEqual(r.pedidos, []);
});

const ghCom = (corridas: unknown, jobs: unknown) => `#!/bin/sh\ncase "$2" in\n  *workflows/deriva-teste.yml/runs*) echo '${JSON.stringify(corridas)}' ;;\n  *runs/77/jobs*) echo '${JSON.stringify(jobs)}' ;;\n  *) exit 1 ;;\nesac\n`;
const GH_ENV = { GITHUB_REPOSITORY: "dono/repo", GITHUB_RUN_ID: "99", GH_TOKEN: "x" };

test("F-T1: com uma falha de produção na última hora, a linha CRÍTICA cala-se (aviso) mas a corrida sai 1", () => {
  const corridas = { workflow_runs: [{ id: 77, created_at: new Date(Date.now() - 20 * 60_000).toISOString() }] };
  const jobs = { jobs: [{ name: "o código de acesso (testes e produção)", steps: [{ name: PASSO_PRODUCAO, conclusion: "failure" }] }] };
  const r = deriva({ status: 200, corpo: { mailer_otp_length: 8 } }, GH_ENV, ghCom(corridas, jobs));
  assert.equal(r.status, 1, r.saida);
  assert.doesNotMatch(r.stdout, /CRÍTICO/);
  assert.match(r.stdout, /::warning title=Código de acesso em produção \(já alertado na última hora\)/);
});

test("F-T2/T3: sem conseguir ler as corridas, ou sem GH_TOKEN, a linha CRÍTICA sai (a falha é para o lado de alertar)", () => {
  const falha = deriva({ status: 200, corpo: { mailer_otp_length: 8 } }, GH_ENV, "#!/bin/sh\nexit 1\n");
  assert.match(falha.stdout, /::error title=CRÍTICO/);
  const semToken = deriva({ status: 200, corpo: { mailer_otp_length: 8 } }, { GITHUB_REPOSITORY: "dono/repo", GITHUB_RUN_ID: "99" });
  assert.match(semToken.stdout, /::error title=CRÍTICO/);
});

const parede = (cenario: unknown) => corre("scripts/teste/vigia-parede.mjs", [], cenario);

test("F-P1/P2: 200 a servir o site, ou redirecionamento para fora da Vercel — CRÍTICO e sai 1; o 302 de hoje — sai 0", () => {
  for (const c of [{ status: 200 }, { status: 302, location: "https://teste.vivanomads.com.br/entrar" }, { status: 302, location: "https://vercel.com.atacante.example/login" }]) {
    const r = parede(c);
    assert.equal(r.status, 1, JSON.stringify(c));
    assert.match(r.stdout, /::error title=CRÍTICO — a parede do ambiente de testes caiu/, JSON.stringify(c));
  }
  const hoje = parede({ status: 302, location: "https://vercel.com/sso-api?url=https%3A%2F%2Fteste.vivanomads.com.br%2F" });
  assert.equal(hoje.status, 0, hoje.saida);
  assert.equal(parede({ status: 401 }).status, 0);
});

test("F-P3/P4: a rede caída sai 1; o pedido é anónimo, sem seguir, ao endereço do ambiente de testes", () => {
  assert.equal(parede({ falha: true }).status, 1);
  const r = parede({ status: 302, location: "https://vercel.com/sso-api" });
  assert.deepEqual(r.pedidos.map((p) => [p.url, p.metodo, p.redirect, p.cabecalhos]), [[`${SITE_TESTE}/`, "GET", "manual", []]]);
});
