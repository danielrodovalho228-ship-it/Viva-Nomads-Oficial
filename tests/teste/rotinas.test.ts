/*
  E1271 PR 3 (peça 2) — a agenda das rotinas no ambiente de testes (ESPEC-E1271 v2, P3.5, D6). O rotinas-teste.yml chama
  as 18 rotinas do vercel.json (todas menos a vigia da suíte, ORDEM-2054) no site de testes, com TESTE_CRON_SECRET, em minutos fora dos picos. À mão aceita a
  rotina e um `agora`; as seis rotinas que não lêem `?agora=` só correm na hora real, e o `agora` para elas é recusado,
  nomeando-as.
    R1  uma rotina no vercel.json sem par na agenda de testes (ou o contrário): vermelho;
    R2  `agora` numa das seis rotinas sem `?agora=`: recusa, nomeando-a (e as seis são exactamente as que não o lêem);
    R3  uma rotina chamada sem o segredo: 401 (todas exigem o Bearer do CRON_SECRET).
  Roda: node --test tests/teste/rotinas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { AGENDA_TESTE, FORA_DA_AGENDA_TESTE, SEM_AGORA, validarDisparo, rotinasDoDisparo, chamarRotina, SITE_TESTE } from "../../scripts/teste/rotinas.mjs";

const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as { crons: { path: string; schedule: string }[] };
const nomeDe = (p: string) => p.replace("/api/cron/", "");
const yaml = createRequire(import.meta.url)("js-yaml") as { load: (s: string) => unknown };

test("R1 — paridade: cada rotina do vercel.json tem par na agenda de testes, e nenhuma a mais", () => {
  // ORDEM-DUET-2054 (asserção alterada): a paridade descontando as que ficam fora da agenda de testes, que têm de
  // existir no vercel.json e ser só a vigia da suíte.
  assert.deepEqual(Object.keys(AGENDA_TESTE).sort(), vercel.crons.map((c) => nomeDe(c.path)).filter((r) => !FORA_DA_AGENDA_TESTE.includes(r)).sort());
  assert.deepEqual(FORA_DA_AGENDA_TESTE, ["vigia-suite"]);
  assert.ok(vercel.crons.some((c) => nomeDe(c.path) === "vigia-suite"), "a vigia continua no vercel.json (produção)");
  // E1283: a rotina assinatura-entrada entra (asserção alterada: 16 → 17). ORDEM-DUET-2054: a vigia sai (17 → 16).
  // ASSERÇÃO ALTERADA (E1460 fatia 1): a verificação diária dos documentos documentos-pagamentos entra (16 → 17).
  // ASSERÇÃO ALTERADA (E1387 F2, 0422): a limpeza da vistoria guiada vistoria-guiada-pendentes entra (17 → 18).
  assert.equal(Object.keys(AGENDA_TESTE).length, 18);
});

test("a agenda de testes: minutos fora dos picos (nunca :00 nem :30) e expressões de cinco campos", () => {
  for (const [rotina, cron] of Object.entries(AGENDA_TESTE)) {
    const campos = (cron as string).split(" ");
    assert.equal(campos.length, 5, rotina);
    assert.ok(!["0", "30"].includes(campos[0]), `${rotina}: minuto ${campos[0]}`);
  }
});

test("R2 — as seis rotinas sem ?agora= são exactamente as que não lêem o agora no código", () => {
  const semNoCodigo = readdirSync("src/app/api/cron")
    .filter((r) => !/searchParams\.get\("agora"\)/.test(readFileSync(`src/app/api/cron/${r}/route.ts`, "utf8")))
    // ORDEM-DUET-2054 (asserção alterada): só as rotinas da agenda de testes; a vigia saiu dela (6 → 5).
    .filter((r) => !FORA_DA_AGENDA_TESTE.includes(r))
    .sort();
  assert.deepEqual([...SEM_AGORA].sort(), semNoCodigo);
  // ASSERÇÃO ALTERADA (E1387 F2, 0422): a vistoria-guiada-pendentes apaga e não corre com hora simulada (5 → 6).
  assert.equal(SEM_AGORA.length, 6);
});

test("R2 — o disparo à mão: agora numa rotina sem ?agora= recusa, nomeando-a; rotina desconhecida e agora inválido também", () => {
  assert.deepEqual(validarDisparo({ rotina: "calendario", agora: "2026-12-01T10:00:00Z" }), []);
  assert.deepEqual(validarDisparo({ rotina: "atendimento", agora: "" }), []);
  for (const r of SEM_AGORA) {
    const e = validarDisparo({ rotina: r, agora: "2026-12-01T10:00:00Z" });
    assert.ok(e.some((m) => m.includes(r) && /agora/.test(m)), `${r}: ${e.join("; ")}`);
  }
  assert.ok(validarDisparo({ rotina: "nao-existe", agora: "" }).some((m) => /nao-existe/.test(m)));
  assert.ok(validarDisparo({ rotina: "calendario", agora: "ontem" }).some((m) => /agora/.test(m)));
});

test("o disparo agendado chama as rotinas cuja expressão é a do evento; o manual chama só a pedida", () => {
  const [rotina, cron] = Object.entries(AGENDA_TESTE)[0] as [string, string];
  assert.ok(rotinasDoDisparo({ agenda: cron, rotina: "" }).includes(rotina));
  assert.deepEqual(rotinasDoDisparo({ agenda: "", rotina: "vistoria" }), ["vistoria"]);
  assert.deepEqual(rotinasDoDisparo({ agenda: "1 2 3 4 5", rotina: "" }), []);
});

test("chamarRotina: GET no site de testes com o Bearer do segredo e o agora; qualquer resposta que não seja 200 é vermelha", async () => {
  assert.equal(SITE_TESTE, "https://teste.vivanomads.com.br");
  const vistos: { url: string; auth?: string; bypass?: string }[] = [];
  const ok = async (url: string, init?: { headers?: Record<string, string> }) => (vistos.push({ url, auth: init?.headers?.Authorization, bypass: init?.headers?.["x-vercel-protection-bypass"] }), new Response("{}", { status: 200 }));
  assert.deepEqual(await chamarRotina({ rotina: "calendario", agora: "2026-12-01T10:00:00Z", segredo: "s", bypass: "b", fetch: ok }), []);
  assert.deepEqual(vistos[0], { url: `${SITE_TESTE}/api/cron/calendario?agora=2026-12-01T10%3A00%3A00Z`, auth: "Bearer s", bypass: "b" });
  await chamarRotina({ rotina: "atendimento", agora: "", segredo: "s", fetch: ok });
  assert.equal(vistos[1].url, `${SITE_TESTE}/api/cron/atendimento`);
  const e401 = await chamarRotina({ rotina: "calendario", agora: "", segredo: "s", fetch: async () => new Response("{}", { status: 401 }) });
  assert.ok(e401.some((m) => /calendario/.test(m) && /401/.test(m)));
  assert.ok((await chamarRotina({ rotina: "calendario", agora: "", segredo: "", fetch: ok })).some((m) => /TESTE_CRON_SECRET/.test(m)), "sem segredo não chama");
});

test("R3 — todas as rotinas exigem o Bearer do CRON_SECRET e respondem 401 sem ele", () => {
  for (const r of readdirSync("src/app/api/cron")) {
    const src = readFileSync(`src/app/api/cron/${r}/route.ts`, "utf8");
    assert.match(src, /CRON_SECRET/, r);
    assert.match(src, /status: 401/, r);
  }
});

test("o rotinas-teste.yml: a agenda inteira, o disparo à mão (rotina e agora), a guarda dos forks, só segredos de testes", () => {
  const texto = readFileSync(".github/workflows/rotinas-teste.yml", "utf8");
  const wf = yaml.load(texto) as { on: { schedule: { cron: string }[]; workflow_dispatch: { inputs: Record<string, unknown> } }; jobs: Record<string, { if?: string; steps: { name?: string; run?: string; env?: Record<string, string> }[] }> };
  assert.deepEqual(wf.on.schedule.map((s) => s.cron).sort(), [...new Set(Object.values(AGENDA_TESTE) as string[])].sort());
  assert.deepEqual(Object.keys(wf.on.workflow_dispatch.inputs).sort(), ["agora", "rotina"]);
  const job = wf.jobs.rotinas;
  assert.equal(job.if, "github.repository == 'danielrodovalho228-ship-it/Viva-Nomads-Oficial'");
  const passo = job.steps.find((s) => s.run === "node scripts/teste/rotinas.mjs")!;
  assert.deepEqual(passo.env, {
    TESTE_CRON_SECRET: "${{ secrets.TESTE_CRON_SECRET }}",
    TESTE_VERCEL_BYPASS: "${{ secrets.TESTE_VERCEL_BYPASS }}",
    AGENDA: "${{ github.event.schedule }}",
    ROTINA: "${{ inputs.rotina }}",
    AGORA: "${{ inputs.agora }}",
  });
  assert.doesNotMatch(texto, /secrets\.(CRON_SECRET|SUPABASE_DB_URL|SUPABASE_SERVICE_ROLE_KEY)\b/);
  assert.doesNotMatch(texto, /\|\|\s*true|continue-on-error|exit 0/);
});

test("o CLI: o agora numa rotina sem ?agora= sai ≠ 0 nomeando-a, sem chamar o site", () => {
  const r = spawnSync(process.execPath, ["scripts/teste/rotinas.mjs"], { env: { PATH: process.env.PATH ?? "", TESTE_CRON_SECRET: "s", ROTINA: "atendimento", AGORA: "2026-12-01T10:00:00Z" } as unknown as NodeJS.ProcessEnv, encoding: "utf8", timeout: 20000 });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /::error::.*atendimento.*agora/);
  assert.doesNotMatch(r.stderr, /fetch failed|ENOTFOUND/);
});

// A mordida da Pista 3 (head 8194648a1): X2 e X3 — o caminho de saída do CLI. O fetch do processo filho é trocado por
// um que responde 500 (pré-carregado com --import), por isso nada sai para a rede.
const FETCH_500 = `data:text/javascript,globalThis.fetch=async()=>new Response("{}",{status:500})`;
const correrCli = (env: Record<string, string>) =>
  spawnSync(process.execPath, [`--import=${FETCH_500}`, "scripts/teste/rotinas.mjs"], { env: { PATH: process.env.PATH ?? "", TESTE_CRON_SECRET: "s", ...env } as unknown as NodeJS.ProcessEnv, encoding: "utf8", timeout: 20000 });

test("F-X2 — o CLI: uma rotina que responde 500 sai ≠ 0, nomeando a rotina e o 500", () => {
  const r = correrCli({ ROTINA: "vistoria" });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /::error::rotinas: a rotina vistoria respondeu 500/);
  assert.doesNotMatch(r.stdout, /✓ vistoria/);
});

test("F-X3 — o CLI: um evento agendado que não casa com nenhuma rotina sai ≠ 0 (nunca verde vazio)", () => {
  const r = correrCli({ AGENDA: "1 2 3 4 5" });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /::error::rotinas: nenhuma rotina para este disparo \(agenda "1 2 3 4 5"\)/);
});
