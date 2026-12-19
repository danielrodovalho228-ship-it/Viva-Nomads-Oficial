/*
  E1271 PR 2 — o Auth do projeto de testes, o workflow da semente e a fumaça do elenco (ESPEC-E1271 v2, P2.4 e DV2-1 (a)).
    S11  o passo do Auth lê disable_signup (ou mailer_autoconfirm) desligado de volta → o workflow falha;
    o semear-teste.yml só corre à mão, com a guarda dos forks, nunca lê produção (só o host, para comparar), põe o Auth
    antes de semear e guarda o segredo do TOTP num artefacto de 1 dia, nunca no log;
    a fumaça da esteira, com o elenco: a equipe e uma persona entram por senha e lêem o próprio perfil.
  Roda: node --test tests/teste/semear-workflow.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { conferirAuth, configurarAuth, refDoProjeto } from "../../scripts/teste/auth-teste.mjs";
import { fumacaDoElenco } from "../../scripts/teste/fumaca.mjs";

const yaml = createRequire(import.meta.url)("js-yaml") as { load: (s: string) => unknown };
type Passo = { name?: string; uses?: string; if?: string; run?: string; env?: Record<string, string>; with?: Record<string, unknown> };
type Fluxo = { on: Record<string, unknown>; jobs: Record<string, { if?: string; steps: Passo[] }> };
const S = (n: string) => `\${{ secrets.${n} }}`;

// E1280: a leitura de volta certa leva também o comprimento do código (mailer_otp_length = 6; ver a t1828).
const OTP = { mailer_otp_length: 6 };

test("S11 — o Auth conferido de volta: disable_signup e mailer_autoconfirm têm de estar ligados", () => {
  assert.deepEqual(conferirAuth({ disable_signup: true, mailer_autoconfirm: true, ...OTP }), []);
  assert.ok(conferirAuth({ disable_signup: false, mailer_autoconfirm: true, ...OTP }).some((m) => /disable_signup/.test(m)));
  assert.ok(conferirAuth({ disable_signup: true, mailer_autoconfirm: false, ...OTP }).some((m) => /mailer_autoconfirm/.test(m)));
  assert.ok(conferirAuth({}).length === 3, "ausente conta como desligado");
  assert.ok(conferirAuth({ disable_signup: "true" as unknown as boolean, mailer_autoconfirm: true, ...OTP }).length === 1, "só true booleano");
});

test("S11 — configurarAuth põe as duas chaves e LÊ DE VOLTA; se a leitura vier desligada, falha", async () => {
  const pedidos: { metodo: string; url: string; corpo?: unknown }[] = [];
  const api = (leitura: Record<string, unknown>) => async (url: string, init?: { method?: string; body?: string }) => {
    pedidos.push({ metodo: init?.method ?? "GET", url, corpo: init?.body ? JSON.parse(init.body) : undefined });
    return new Response(JSON.stringify(init?.method === "PATCH" ? {} : leitura), { status: 200 });
  };
  assert.deepEqual(await configurarAuth({ ref: "abc", token: "t", fetch: api({ disable_signup: true, mailer_autoconfirm: true, ...OTP }) }), []);
  assert.deepEqual(pedidos.map((p) => p.metodo), ["PATCH", "GET"]);
  assert.equal(pedidos[0].url, "https://api.supabase.com/v1/projects/abc/config/auth");
  assert.deepEqual(pedidos[0].corpo, { disable_signup: true, mailer_autoconfirm: true, ...OTP });
  const e = await configurarAuth({ ref: "abc", token: "t", fetch: api({ disable_signup: false, mailer_autoconfirm: true, ...OTP }) });
  assert.ok(e.some((m) => /disable_signup/.test(m)), e.join("; "));
  const erroApi = await configurarAuth({ ref: "abc", token: "t", fetch: async () => new Response("{}", { status: 401 }) });
  assert.ok(erroApi.length > 0);
});

test("o ref do projeto vem do host de TESTE_SUPABASE_URL (<ref>.supabase.co)", () => {
  assert.equal(refDoProjeto("https://sslopjrgkqbpekvniakl.supabase.co"), "sslopjrgkqbpekvniakl");
  assert.equal(refDoProjeto("https://exemplo.com"), null);
  assert.equal(refDoProjeto("lixo"), null);
});

test("S11 — o CLI do Auth sem token ou sem ref sai ≠ 0", () => {
  const r = spawnSync(process.execPath, ["scripts/teste/auth-teste.mjs"], { env: { PATH: process.env.PATH ?? "" } as unknown as NodeJS.ProcessEnv, encoding: "utf8" });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /::error::/);
});

test("o semear-teste.yml: só à mão, guarda dos forks, Auth antes da semente, só segredos de testes, TOTP num artefacto de 1 dia", () => {
  const wf = yaml.load(readFileSync(".github/workflows/semear-teste.yml", "utf8")) as Fluxo;
  assert.deepEqual(Object.keys(wf.on), ["workflow_dispatch"]);
  const job = wf.jobs.semear;
  assert.equal(job.if, "github.repository == 'danielrodovalho228-ship-it/Viva-Nomads-Oficial'");
  const nomes = job.steps.filter((s) => s.name).map((s) => s.name);
  // ASSERÇÃO ALTERADA (Z-067, Gerente): mais dois passos no fim — instalar o Chromium e assinar a estadia do Zeus pelo
  // site de testes (tests/teste/ordem-z067-assinatura-pelo-site.test.ts); antes, só os três primeiros.
  assert.deepEqual(nomes, [
    "O Auth do projeto de testes (cadastro fechado, sem confirmação), lido de volta",
    "A semente",
    "O segredo do TOTP da equipe (só se foi inscrito agora)",
    "Instalar o Chromium do Playwright",
    "Assinar a estadia da Z-067 pelo site de testes (a prova no dossiê)",
    // ASSERÇÃO ALTERADA (Z-066, Gerente, 13/12): mais um passo no fim, só com aprovar_documento_z066 — aprovar o
    // documento de teste 018f02bc (tests/teste/ordem-z066-aprovar-documento.test.ts); os cinco de cima ficam de fora nessa corrida.
    "Aprovar o documento de teste da Z-066 (só o registo 018f02bc, em nome da equipe)",
    // ASSERÇÃO ALTERADA (T-DOC, Gerente 14/12; junção Pista 3 com a Z-066): mais um passo no fim, só com
    // documento_pendente_t9 (tests/teste/ordem-t9-documento-pendente.test.ts); os cinco da semente ficam de fora nessa corrida.
    "Deixar um documento pendente para os portões do T-DOC (sem imóvel, do paulo.essencial)",
    // ASSERÇÃO ALTERADA (repor o papel do proprietário, 15/12): mais um passo no fim, só com repor_papel_proprietario
    // (tests/teste/ordem-repor-papel-proprietario.test.ts); os cinco da semente ficam de fora nessa corrida.
    "Repor a conta de teste do proprietário no modo proprietário (só papel_ativo e preferred_mode)",
    // ASSERÇÃO ALTERADA (a conta só de morador, §80, 18/12): mais um passo, só com semente_so_morador
    // (tests/teste/semente-so-morador.test.ts); a semente geral fica de fora nessa corrida.
    "Criar a conta só de morador, se faltar, e conferi-la (§80; só essa conta, nada mais)",
    // ASSERÇÃO ALTERADA (estadia curta da prova da saída, 17/12): mais dois passos no fim, cada um só com o seu input
    // (tests/teste/ordem-semente-estadia-curta.test.ts); os cinco da semente ficam de fora nessas corridas.
    "Semear a estadia curta da prova da saída (só o nascimento; a saída pelas portas do produto)",
    "Apagar a estadia curta (só o que tem a marca)",
    // ASSERÇÃO ALTERADA (a tabela F0–F5 da saída, 17/12): mais três passos no fim, só com exercicio_saida
    // (tests/teste/ordem-exercicio-saida.test.ts): o Chromium, o exercício pelas telas e o artefacto das capturas.
    "Instalar o Chromium do Playwright (exercício da saída)",
    "Correr a tabela F0–F5 da saída pelas telas do site de teste",
    "As capturas do exercício da saída (390 e 1280)",
  ]);
  const auth = job.steps.find((s) => s.name?.startsWith("O Auth"))!;
  assert.equal(auth.run, "node scripts/teste/auth-teste.mjs");
  assert.deepEqual(auth.env, { TESTE_SUPABASE_URL: S("TESTE_SUPABASE_URL"), TESTE_SUPABASE_ACCESS_TOKEN: S("TESTE_SUPABASE_ACCESS_TOKEN") });
  const semente = job.steps.find((s) => s.name === "A semente")!;
  assert.equal(semente.run, "node scripts/teste/semear.mjs");
  assert.deepEqual(semente.env, {
    TESTE_SUPABASE_URL: S("TESTE_SUPABASE_URL"),
    TESTE_SUPABASE_SERVICE_ROLE_KEY: S("TESTE_SUPABASE_SERVICE_ROLE_KEY"),
    TESTE_SUPABASE_ANON_KEY: S("TESTE_SUPABASE_ANON_KEY"),
    TESTE_SENHA: S("TESTE_SENHA"),
    PRODUCAO_SUPABASE_HOST: "${{ vars.PRODUCAO_SUPABASE_HOST }}",
    SAIDA_TOTP: "${{ runner.temp }}/totp-equipe.txt",
  });
  const artefacto = job.steps.find((s) => s.name?.startsWith("O segredo do TOTP"))!;
  assert.equal(artefacto.uses, "actions/upload-artifact@v4");
  assert.equal(artefacto.with?.["retention-days"], 1);
  assert.equal(artefacto.with?.["if-no-files-found"], "ignore");
  const texto = readFileSync(".github/workflows/semear-teste.yml", "utf8");
  assert.doesNotMatch(texto, /secrets\.SUPABASE_DB_URL|secrets\.SUPABASE_SERVICE_ROLE_KEY|secrets\.NEXT_PUBLIC/, "nunca um segredo de produção");
  assert.doesNotMatch(texto, /\|\|\s*true|continue-on-error|exit 0/);
});

test("a fumaça do elenco: a equipe e uma persona entram por senha e lêem o próprio perfil; qualquer falha é vermelha", async () => {
  const chamadas: string[] = [];
  const ok = async (url: string, init?: { method?: string; body?: string }) => {
    chamadas.push(`${init?.method ?? "GET"} ${url.replace(/^https:\/\/t\.supabase\.co/, "")}`);
    if (url.includes("/auth/v1/token")) return new Response(JSON.stringify({ access_token: "tok" }), { status: 200 });
    const email = decodeURIComponent(/email=eq\.([^&]+)/.exec(url)?.[1] ?? "");
    return new Response(JSON.stringify([{ email }]), { status: 200 });
  };
  assert.deepEqual(await fumacaDoElenco({ url: "https://t.supabase.co", chave: "anon", senha: "s", fetch: ok }), []);
  assert.ok(chamadas.some((c) => c.includes("equipe.decide%40teste.vivanomads.test") || c.includes("equipe.decide@teste.vivanomads.test")));
  assert.ok(chamadas.filter((c) => c.startsWith("POST /auth/v1/token?grant_type=password")).length >= 2);
  const semLogin = async (url: string) => (url.includes("/auth/v1/token") ? new Response("{}", { status: 400 }) : new Response("[]", { status: 200 }));
  assert.ok((await fumacaDoElenco({ url: "https://t.supabase.co", chave: "anon", senha: "s", fetch: semLogin })).some((m) => /equipe\.decide/.test(m)));
  const semPerfil = async (url: string) => (url.includes("/auth/v1/token") ? new Response(JSON.stringify({ access_token: "tok" }), { status: 200 }) : new Response("[]", { status: 200 }));
  assert.ok((await fumacaDoElenco({ url: "https://t.supabase.co", chave: "anon", senha: "s", fetch: semPerfil })).length >= 2);
});

test("S11 — o CLI do Auth com o endereço certo e sem token: sai ≠ 0, nomeia o token, sem chamar a API", () => {
  const r = spawnSync(process.execPath, ["scripts/teste/auth-teste.mjs"], { env: { PATH: process.env.PATH ?? "", TESTE_SUPABASE_URL: "https://abc123.supabase.co" } as unknown as NodeJS.ProcessEnv, encoding: "utf8", timeout: 20000 });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /::error::Auth: falta TESTE_SUPABASE_ACCESS_TOKEN/);
  assert.doesNotMatch(r.stderr, /API de gestão/, "não chega a chamar a API");
});

test("a fumaça (CLI) entra com o elenco: leitura pública verde e login recusado → sai ≠ 0 nomeando a equipe", () => {
  const cli = `${process.cwd()}/scripts/teste/fumaca.mjs`;
  const r = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", `globalThis.fetch = async (u) => String(u).includes("/auth/v1/token") ? new Response("{}", { status: 400 }) : new Response("[]", { status: 200 }); process.argv[1] = ${JSON.stringify(cli)}; await import(${JSON.stringify(`file://${cli}`)});`],
    { env: { PATH: process.env.PATH ?? "", TESTE_SUPABASE_URL: "https://t.invalid", TESTE_SUPABASE_ANON_KEY: "k", TESTE_SENHA: "s" } as unknown as NodeJS.ProcessEnv, encoding: "utf8" },
  );
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /::error::fumaça: equipe\.decide@teste\.vivanomads\.test não entra por senha/);
});
