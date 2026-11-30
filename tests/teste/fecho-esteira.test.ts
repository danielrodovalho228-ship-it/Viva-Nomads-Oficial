/*
  E1271 PR 1 — o fecho da mordida da Pista 3 (ORDEM-DUET 1515): a esteira lida com o YAML PARSEADO (js-yaml), passo a
  passo pelo nome, em vez de procurar texto. As três fugas graves que a procura de texto deixava passar:
    A1-m1  o passo "Aplicar no ambiente de testes" com o segredo de produção (o texto TESTE_SUPABASE_DB_URL estava noutro
           passo do mesmo job);
    A1b-m2 a trava com "|| true" (a recusa engolida);
    A6-m3b a guarda do job de produção com "&& always()" (produção a correr com os testes vermelhos).
  E as restantes: "|| true"/"exit 0"/if a mais em qualquer passo, a guarda diária sem workflow_dispatch, o job de testes
  sem a guarda dos forks, um echo de um segredo TESTE_*, e o caminho vermelho das CLIs (saem com código ≠ 0).
  O A4-m1 (a deriva a sair com 0 havendo diferenças) fecha-se no laboratório: o segundo caso da t1826.
  Roda: node --test tests/teste/fecho-esteira.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";

// O js-yaml já vem com o eslint (sem tipos próprios): o mínimo que usamos.
const yaml = createRequire(import.meta.url)("js-yaml") as { load: (s: string) => unknown };

type Passo = { name?: string; uses?: string; if?: string; run?: string; env?: Record<string, string>; with?: Record<string, unknown>; "continue-on-error"?: unknown };
type Job = { if?: string; needs?: string | string[]; "runs-on"?: string; "timeout-minutes"?: number; env?: Record<string, string>; steps: Passo[]; "continue-on-error"?: unknown };
type Fluxo = { on: Record<string, unknown>; jobs: Record<string, Job> };

const ler = (f: string) => yaml.load(readFileSync(f, "utf8")) as Fluxo;
const esteira = ler(".github/workflows/aplicar-migracoes.yml");
const diaria = ler(".github/workflows/deriva-teste.yml");
const preparar = ler(".github/workflows/preparar-banco-teste.yml");

const GUARDA = "github.repository == 'danielrodovalho228-ship-it/Viva-Nomads-Oficial'";
const S = (nome: string) => `\${{ secrets.${nome} }}`;
const passo = (job: Job, nome: string) => {
  const p = job.steps.filter((s) => s.name === nome);
  assert.equal(p.length, 1, `um só passo "${nome}"; há: ${job.steps.map((s) => s.name ?? s.uses).join(" | ")}`);
  return p[0];
};
const todosOsPassos = () => [esteira, diaria, preparar].flatMap((f) => Object.values(f.jobs).flatMap((j) => j.steps));

test("fecho A6 — produção: if exactamente a guarda do repositório, needs exactamente teste, sem continue-on-error", () => {
  const p = esteira.jobs.producao;
  assert.equal(p.if, GUARDA);
  assert.equal(p.needs, "teste");
  assert.equal(p["continue-on-error"], undefined);
  assert.equal(esteira.jobs.teste.if, GUARDA, "o job de testes com a guarda dos forks (T1), e nada mais (A1b-m3)");
  assert.equal(esteira.jobs.teste["continue-on-error"], undefined);
  assert.deepEqual(Object.keys(esteira.jobs).sort(), ["producao", "teste"]);
  const aplicar = passo(p, "Aplicar migrações pendentes");
  assert.equal(aplicar.if, undefined);
  assert.equal(aplicar.env?.SUPABASE_DB_URL, S("SUPABASE_DB_URL"));
});

test("fecho A1/A1b/A3/A7 — o job de testes, passo a passo: env, if e run exactos", () => {
  const t = esteira.jobs.teste;
  const nomes = t.steps.filter((s) => s.name).map((s) => s.name);
  assert.deepEqual(nomes, [
    "A trava (segredos TESTE_* e host diferente de produção)",
    "Dependências (o cliente do Postgres para a deriva)",
    "Cliente do Postgres",
    "Aplicar no ambiente de testes",
    "O alinhamento com produção (idempotente)",
    "A prova da migração (reaplica sem pendentes)",
    "A prova da migração (o banco de testes é igual ao repositório)",
    "A fumaça",
    "O resumo",
  ]);
  assert.equal(t.steps[0].uses, "actions/checkout@v4", "o checkout antes da trava");
  assert.equal(t.steps[1].name, "A trava (segredos TESTE_* e host diferente de produção)", "a trava logo a seguir ao checkout");

  const trava = passo(t, "A trava (segredos TESTE_* e host diferente de produção)");
  assert.equal(trava.if, undefined, "a trava nunca é saltada");
  assert.equal(trava.run, "node scripts/teste/trava-esteira.mjs");
  assert.deepEqual(trava.env, {
    SUPABASE_DB_URL: S("SUPABASE_DB_URL"),
    TESTE_SUPABASE_DB_URL: S("TESTE_SUPABASE_DB_URL"),
    TESTE_SUPABASE_URL: S("TESTE_SUPABASE_URL"),
    TESTE_SUPABASE_ANON_KEY: S("TESTE_SUPABASE_ANON_KEY"),
    TESTE_SENHA: S("TESTE_SENHA"),
  });

  const aplicar = passo(t, "Aplicar no ambiente de testes");
  assert.equal(aplicar.if, undefined);
  assert.deepEqual(aplicar.env, { SUPABASE_DB_URL: S("TESTE_SUPABASE_DB_URL") }, "A1-m1: o aplicar de testes com o banco de testes");
  assert.equal(aplicar.run, "bash scripts/aplicar-migracoes.sh $SIMULAR");

  const real = "env.SIMULAR == ''";
  const alinhar = passo(t, "O alinhamento com produção (idempotente)");
  assert.equal(alinhar.if, real);
  assert.deepEqual(alinhar.env, { TESTE_SUPABASE_DB_URL: S("TESTE_SUPABASE_DB_URL") });
  assert.equal(alinhar.run, 'psql "$TESTE_SUPABASE_DB_URL" -X -q -v ON_ERROR_STOP=1 -f supabase/lab/alinhar-producao.sql > /dev/null');

  const reaplica = passo(t, "A prova da migração (reaplica sem pendentes)");
  assert.equal(reaplica.if, real);
  assert.deepEqual(reaplica.env, { SUPABASE_DB_URL: S("TESTE_SUPABASE_DB_URL") });
  assert.equal(
    reaplica.run,
    [
      'saida="$(bash scripts/aplicar-migracoes.sh --simular)"',
      'echo "$saida"',
      'if echo "$saida" | grep -q "seria aplicada"; then',
      '  echo "::error::depois de aplicar, ainda há pendentes no ambiente de testes: a migração não se regista ou não é idempotente"',
      "  exit 1",
      "fi",
      "",
    ].join("\n"),
  );

  const deriva = passo(t, "A prova da migração (o banco de testes é igual ao repositório)");
  assert.equal(deriva.if, real, "A3-m2: a deriva corre sempre que se aplica");
  assert.deepEqual(deriva.env, { TESTE_SUPABASE_DB_URL: S("TESTE_SUPABASE_DB_URL") });
  assert.equal(deriva.run, "node scripts/teste/deriva.mjs");

  const fumaca = passo(t, "A fumaça");
  assert.equal(fumaca.if, real, "A7-m2");
  assert.deepEqual(fumaca.env, { TESTE_SUPABASE_URL: S("TESTE_SUPABASE_URL"), TESTE_SUPABASE_ANON_KEY: S("TESTE_SUPABASE_ANON_KEY"), TESTE_SENHA: S("TESTE_SENHA") });
  assert.equal(fumaca.run, "node scripts/teste/fumaca.mjs");

  assert.equal(passo(t, "O resumo").if, "failure()");
  assert.equal(t.env?.SIMULAR, "${{ github.event_name == 'workflow_dispatch' && inputs.simular && '--simular' || '' }}");
});

test("fecho — no job de testes só o passo da trava lê o segredo de produção", () => {
  const t = esteira.jobs.teste;
  const leem = t.steps.filter((s) => JSON.stringify(s).includes("secrets.SUPABASE_DB_URL")).map((s) => s.name);
  assert.deepEqual(leem, ["A trava (segredos TESTE_* e host diferente de produção)"]);
  assert.ok(!JSON.stringify(t.env ?? {}).includes("secrets."), "nenhum segredo no env do job");
});

test("fecho — nenhum passo engole um erro (|| true, exit 0, continue-on-error) nem imprime um segredo TESTE_*", () => {
  for (const s of todosOsPassos()) {
    const nome = s.name ?? s.uses;
    assert.equal(s["continue-on-error"], undefined, `${nome}: continue-on-error`);
    if (!s.run) continue;
    // Comparação com o fecho exacto da Pista 3 (ORDEM-DUET 1517): "|| true" em qualquer ponto da linha, e "; true" no fim.
    assert.doesNotMatch(s.run, /\|\|\s*(true|:|exit 0)\b/, `${nome}: || true`);
    assert.doesNotMatch(s.run, /;\s*(true|:|exit 0)\s*$/m, `${nome}: ; true no fim`);
    assert.doesNotMatch(s.run, /\bexit 0\b/, `${nome}: exit 0`);
    assert.doesNotMatch(s.run, /\bset \+e\b/, `${nome}: set +e`);
    assert.doesNotMatch(s.run, /(echo|printf|cat)\b[^\n|]*\$\{?TESTE_/, `${nome}: imprime um segredo TESTE_*`);
  }
});

test("fecho A5 — a guarda diária: agenda e à mão, a guarda dos forks, só o banco de testes, a CLI sem atalho", () => {
  assert.ok("schedule" in diaria.on && "workflow_dispatch" in diaria.on, "A5-m1");
  const j = diaria.jobs.deriva;
  assert.equal(j.if, GUARDA);
  const p = passo(j, "O banco de testes contra o repositório");
  assert.equal(p.if, undefined);
  assert.deepEqual(p.env, { TESTE_SUPABASE_DB_URL: S("TESTE_SUPABASE_DB_URL") });
  assert.equal(p.run, "node scripts/teste/deriva.mjs", "A5-m2");
});

test("fecho — a preparação: só à mão, com a palavra, e o script de sempre", () => {
  assert.deepEqual(Object.keys(preparar.on), ["workflow_dispatch"]);
  const j = preparar.jobs.preparar;
  assert.equal(j.if, `${GUARDA} && inputs.confirmar == 'PREPARAR'`);
  const p = passo(j, "Preparar");
  assert.equal(p.run, "bash scripts/teste/preparar-banco.sh");
  assert.deepEqual(p.env, { SUPABASE_DB_URL: S("SUPABASE_DB_URL"), TESTE_SUPABASE_DB_URL: S("TESTE_SUPABASE_DB_URL") });
});

test("fecho A1b/A7 — o caminho vermelho das CLIs: a trava e a fumaça saem com código ≠ 0", () => {
  const limpo = { PATH: process.env.PATH ?? "" } as unknown as NodeJS.ProcessEnv;
  const semSegredos = spawnSync(process.execPath, ["scripts/teste/trava-esteira.mjs"], { env: limpo, encoding: "utf8" });
  assert.notEqual(semSegredos.status, 0, "A1b-m1: sem segredos");
  assert.match(semSegredos.stderr, /TESTE_SUPABASE_DB_URL/);
  const mesmoHost = spawnSync(process.execPath, ["scripts/teste/trava-esteira.mjs"], {
    env: { ...limpo, SUPABASE_DB_URL: "postgresql://a:b@h.exemplo:5432/x", TESTE_SUPABASE_DB_URL: "postgresql://c:d@h.exemplo:6543/y", TESTE_SUPABASE_URL: "https://t.exemplo", TESTE_SUPABASE_ANON_KEY: "k" },
    encoding: "utf8",
  });
  assert.notEqual(mesmoHost.status, 0, "A1: o mesmo host");
  assert.ok(!mesmoHost.stderr.includes("h.exemplo") && !mesmoHost.stdout.includes("h.exemplo"), "sem imprimir o host");
  const fumaca = spawnSync(process.execPath, ["scripts/teste/fumaca.mjs"], { env: { ...limpo, TESTE_SUPABASE_URL: "http://127.0.0.1:1", TESTE_SUPABASE_ANON_KEY: "k" }, encoding: "utf8" });
  assert.notEqual(fumaca.status, 0, "A7-m3: a fumaça sem resposta");
  assert.match(fumaca.stderr, /::error::fumaça/);
  // Do fecho da Pista 3: a API responde 500 com uma lista — a CLI sai ≠ 0 (fetch substituído antes de carregar a CLI).
  const cli = `${process.cwd()}/scripts/teste/fumaca.mjs`;
  const com500 = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", `globalThis.fetch = async () => new Response("[]", { status: 500 }); process.argv[1] = ${JSON.stringify(cli)}; await import(${JSON.stringify(`file://${cli}`)});`],
    { env: { ...limpo, TESTE_SUPABASE_URL: "https://t.invalid", TESTE_SUPABASE_ANON_KEY: "k" }, encoding: "utf8" },
  );
  assert.notEqual(com500.status, 0, "a fumaça com 500");
  assert.match(com500.stderr, /::error::fumaça: a leitura pública respondeu 500/);
  const deriva = spawnSync(process.execPath, ["scripts/teste/deriva.mjs"], { env: limpo, encoding: "utf8" });
  assert.notEqual(deriva.status, 0, "a deriva sem banco");
});
