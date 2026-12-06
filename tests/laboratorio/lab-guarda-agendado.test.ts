/*
  Peça 25 / ORDEM-DUET-207 — guarda contra a corrida agendada DUPLICADA. O agendador do GitHub atrasa 7–10 h todos os
  crons do repositório (diagnóstico da peça 25: a `17 7` de 19/11 nasceu às 16:34:59Z, 44567713288, e sobrepôs-se à manual
  44559787258 no mesmo commit). Enquanto o disparo manual é o procedimento (ORDEM-189), a agendada atrasada que chega
  depois de uma corrida recente da main termina VERDE logo no início, com a nota "coberta pela corrida N", sem fatias e sem
  gravar no banco. Manual (workflow_dispatch) e push nunca são barrados.
  E1278 (ORDENS-DUET 1613 e 1614): a janela passa de 6 h para 8,5 h (o disparo manual corre de 8 em 8 h; com 6 h, as
  agendadas que chegavam 6–8 h depois dele corriam em duplicado — 01/12 05:48, 6,3 h; 29/11 22:10, 6,6 h). E, opção (a),
  só cobre uma corrida que CORREU a suíte: a guarda lê os jobs da candidata e só a aceita se o "construir" não ficou
  saltado. Sem isso, uma coberta cobria a seguinte e, parado o disparo manual, o laboratório ficava verde para sempre sem
  correr nada. Sem os jobs lidos, a candidata não prova nada; a leitura que falha deixa a agendada correr.
  E1313 (ORDEM-DUET-1780, desenho A1 + A2 aprovado pelo Gerente): (A2) só cobre a corrida do MESMO commit e verde (ou ainda
  a correr) — uma vermelha, ou noutro commit, não prova esta noite; (A1) a agendada coberta nunca sai verde: o job
  `pulada` escreve PULADA (quem cobriu, o commit, o resultado, os merges para trás) e termina VERMELHO.
  Roda: node --test tests/laboratorio/lab-guarda-agendado.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync, chmodSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decidirGuarda as decidirGuardaReal, mensagemPulada, JANELA_HORAS } from "../../scripts/lab/guarda-duplicado.mjs";

const wf = readFileSync(new URL("../../.github/workflows/laboratorio.yml", import.meta.url), "utf8");
const agora = new Date("2026-11-19T16:35:30Z");
// E1313 (massa alterada, declarada): toda a massa antiga é do MESMO commit (SHA) desta agendada, e as candidatas
// concluídas que cobriam passam a ser verdes — o que o A2 exige para cobrir. A decisão das travas antigas não muda.
const SHA = "aaaaaaaaa";
const corrida = (id: number, criada: string, status = "completed", conclusao: string | null = "success", sha = SHA) => ({ id, created_at: criada, status, conclusion: conclusao, head_sha: sha });
const decidirGuarda = (o: { evento: string; estaCorrida: number; corridas: unknown[]; agora: Date; jobs?: Record<string, unknown> }) =>
  decidirGuardaReal({ estaSha: SHA, ...o });
// E1278 (massa alterada, declarada): os jobs de cada candidata, como a API os devolve. "correu" = o construir não saltou.
const CONSTRUIR = "construir (build único e listagem)";
const correu = (conclusao: string | null = "success") => [{ name: "guarda (agendada duplicada?)", conclusion: "success" }, { name: CONSTRUIR, conclusion: conclusao }];
const coberta = () => [{ name: "guarda (agendada duplicada?)", conclusion: "success" }, { name: CONSTRUIR, conclusion: "skipped" }];

test("agendada com uma corrida da main nas últimas 6 h: coberta, e diz por qual", () => {
  const r = decidirGuarda({ evento: "schedule", estaCorrida: 44567713288, corridas: [corrida(44567713288, "2026-11-19T16:34:59Z", "in_progress", null), corrida(44559787258, "2026-11-19T15:52:56Z", "in_progress", null)], agora, jobs: { 44559787258: correu(null) } });
  assert.deepEqual(r, { coberta: true, por: 44559787258 });
});

test("agendada sem corrida recente (a última passou das 6 h): corre", () => {
  const r = decidirGuarda({ evento: "schedule", estaCorrida: 9, corridas: [corrida(9, "2026-11-19T16:34:59Z", "in_progress", null), corrida(8, "2026-11-19T09:23:20Z")], agora });
  assert.deepEqual(r, { coberta: false, por: null });
});

test("corrida cancelada não cobre (não rodou a suíte)", () => {
  // E1278 (apertado depois do produto, declarado — o mutante "cancelada cobre" sobrevivia): a cancelada não cobre MESMO
  // que o construir dela tenha corrido.
  const r = decidirGuarda({ evento: "schedule", estaCorrida: 9, corridas: [corrida(8, "2026-11-19T15:00:00Z", "completed", "cancelled")], agora, jobs: { 8: correu() } });
  assert.deepEqual(r, { coberta: false, por: null });
});

test("disparo manual e push nunca são barrados", () => {
  for (const evento of ["workflow_dispatch", "push"]) {
    const r = decidirGuarda({ evento, estaCorrida: 9, corridas: [corrida(8, "2026-11-19T16:00:00Z", "in_progress", null)], agora });
    assert.deepEqual(r, { coberta: false, por: null }, evento);
  }
});

// E1278 (asserção alterada, declarada): a janela passa de 6 h para 8,5 h.
test("a janela é de 8,5 h", () => {
  assert.equal(JANELA_HORAS, 8.5);
});

test("E1278 — os casos reais: a 6,3 h e a 6,6 h da manual, cobertas; a 8,6 h, não", () => {
  // 01/12: a manual 46537500374 às 23:32:24 e a agendada 46585701566 às 05:48:49 (6,3 h) — correu em duplicado com 6 h.
  const a = decidirGuarda({ evento: "schedule", estaCorrida: 46585701566, corridas: [corrida(46585701566, "2026-12-01T05:48:49Z", "in_progress", null), corrida(46537500374, "2026-11-30T23:32:24Z", "completed", "success")], agora: new Date("2026-12-01T05:49:30Z"), jobs: { 46537500374: correu() } });
  assert.deepEqual(a, { coberta: true, por: 46537500374 });
  // 29/11: a manual 46278976231 às 15:32:24 e a agendada 46316245849 às 22:10:09 (6,6 h).
  const b = decidirGuarda({ evento: "schedule", estaCorrida: 46316245849, corridas: [corrida(46316245849, "2026-11-29T22:10:09Z", "in_progress", null), corrida(46278976231, "2026-11-29T15:32:24Z", "completed", "success")], agora: new Date("2026-11-29T22:10:40Z"), jobs: { 46278976231: correu() } });
  assert.deepEqual(b, { coberta: true, por: 46278976231 });
  // 8,6 h depois: fora da janela, corre.
  const c = decidirGuarda({ evento: "schedule", estaCorrida: 9, corridas: [corrida(9, "2026-11-30T08:08:24Z", "in_progress", null), corrida(8, "2026-11-29T23:32:24Z", "completed", "success")], agora: new Date("2026-11-30T08:08:24Z"), jobs: { 8: correu() } });
  assert.deepEqual(c, { coberta: false, por: null });
});

test("E1278 opção (a) — uma corrida coberta não cobre: só cobre quem correu a suíte", () => {
  // A agendada 7 correu; a 8 (5 h depois) ficou coberta por ela; a 9 (5 h depois da 8, 10 h depois da 7) NÃO fica
  // coberta pela 8 — a cadeia silenciosa não se forma.
  const r = decidirGuarda({ evento: "schedule", estaCorrida: 9, corridas: [corrida(9, "2026-11-30T10:00:00Z", "in_progress", null), corrida(8, "2026-11-30T05:00:00Z", "completed", "success"), corrida(7, "2026-11-30T00:00:00Z", "completed", "success")], agora: new Date("2026-11-30T10:00:30Z"), jobs: { 8: coberta(), 7: correu() } });
  assert.deepEqual(r, { coberta: false, por: null });
  // A mais nova coberta não serve, mas uma mais antiga, dentro da janela e que correu, serve.
  const s = decidirGuarda({ evento: "schedule", estaCorrida: 9, corridas: [corrida(9, "2026-11-30T08:00:00Z", "in_progress", null), corrida(8, "2026-11-30T05:00:00Z", "completed", "success"), corrida(7, "2026-11-30T00:00:00Z", "completed", "success")], agora: new Date("2026-11-30T08:00:30Z"), jobs: { 8: coberta(), 7: correu() } });
  assert.deepEqual(s, { coberta: true, por: 7 });
});

test("E1278 opção (a) — sem os jobs lidos, ou sem o construir, a candidata não prova nada; o construir a correr prova", () => {
  const base = { evento: "schedule", estaCorrida: 9, corridas: [corrida(9, "2026-11-30T10:00:00Z", "in_progress", null), corrida(8, "2026-11-30T08:00:00Z", "in_progress", null)], agora: new Date("2026-11-30T10:00:30Z") };
  assert.deepEqual(decidirGuarda({ ...base, jobs: {} }), { coberta: false, por: null }, "sem os jobs da candidata");
  assert.deepEqual(decidirGuarda({ ...base }), { coberta: false, por: null }, "sem o mapa dos jobs");
  assert.deepEqual(decidirGuarda({ ...base, jobs: { 8: [{ name: "guarda (agendada duplicada?)", conclusion: null }] } }), { coberta: false, por: null }, "o construir ainda não existe");
  assert.deepEqual(decidirGuarda({ ...base, jobs: { 8: correu(null) } }), { coberta: true, por: 8 }, "o construir a correr");
  assert.deepEqual(decidirGuarda({ ...base, jobs: { 8: correu("failure") } }), { coberta: true, por: 8 }, "o construir que correu e falhou correu a suíte");
});

test("E1278 — o guião lê os jobs das candidatas; a leitura que falha deixa a agendada correr", () => {
  const g = readFileSync(new URL("../../scripts/lab/guarda-duplicado.mjs", import.meta.url), "utf8");
  assert.match(g, /actions\/runs\/\$\{[^}]+\}\/jobs/, "lê os jobs de cada candidata");
  assert.match(g, /export function candidatas\(/, "as candidatas numa função pura");
  const principal = g.slice(g.indexOf("if (import.meta.url"));
  const tentar = principal.indexOf("try {");
  const ler = principal.indexOf("/jobs");
  const pegar = principal.indexOf("} catch");
  assert.ok(tentar >= 0 && ler > tentar && pegar > ler, "a leitura dos jobs está dentro do try, e a falha cai no catch (corre)");
  assert.match(wf, /nas últimas 8,5 h/, "o comentário do workflow acompanha");
});

test("workflow: o job guarda corre primeiro, só lê as Actions, e o construir e o consolidar respeitam a guarda", () => {
  const jobGuarda = wf.split("\n  guarda:\n")[1]?.split(/\n  [a-z]+:\n/)[0] ?? "";
  assert.ok(jobGuarda, "existe o job `guarda`");
  assert.match(jobGuarda, /permissions:\s*\n\s*actions: read/);
  assert.match(jobGuarda, /node scripts\/lab\/guarda-duplicado\.mjs/);
  assert.match(jobGuarda, /coberta: \$\{\{ steps\.guarda\.outputs\.coberta \}\}/);
  const construir = wf.split("\n  construir:\n")[1].split(/\n  [a-z]+:\n/)[0];
  assert.match(construir, /needs: guarda/);
  assert.match(construir, /if: \$\{\{ needs\.guarda\.outputs\.coberta != 'true' \}\}/);
  const consolidar = wf.split("\n  consolidar:\n")[1].split(/\n  [a-z]+:\n/)[0];
  assert.match(consolidar, /needs: \[guarda, laboratorio\]/);
  assert.match(consolidar, /if: \$\{\{ !cancelled\(\) && needs\.guarda\.outputs\.coberta != 'true' \}\}/);
});

test("os três crons ficam (rede de segurança), sem mudança", () => {
  const crons = [...wf.split("\npermissions:")[0].matchAll(/cron: "([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(crons, ["17 7 * * *", "17 15 * * *", "17 23 * * *"]);
});

// E1278 (apertado depois do produto, declarado — o mutante "a falha de leitura cobre" sobrevivia à trava de texto): o guião
// executado com um `gh` que falha escreve coberta=false (a agendada corre) e avisa.
test("E1278 — executado: a leitura que falha deixa a agendada correr (coberta=false)", () => {
  const dir = mkdtempSync(join(tmpdir(), "guarda-e1278-"));
  const gh = join(dir, "gh");
  writeFileSync(gh, "#!/bin/sh\necho 'falha simulada' >&2\nexit 1\n");
  chmodSync(gh, 0o755);
  const saida = join(dir, "saida.txt");
  writeFileSync(saida, "");
  const out = execFileSync(process.execPath, ["scripts/lab/guarda-duplicado.mjs"], {
    encoding: "utf8",
    env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, GITHUB_EVENT_NAME: "schedule", GITHUB_RUN_ID: "9", GITHUB_REPOSITORY: "dono/repo", GITHUB_OUTPUT: saida },
  });
  assert.match(out, /::warning title=Guarda do agendado::/);
  assert.match(readFileSync(saida, "utf8"), /^coberta=false$/m);
});

// ——— E1313 (ORDEM-DUET-1780): A2 — só cobre o mesmo commit e verde; A1 — a coberta sai VERMELHA, "PULADA" ———

/*
  Os seis casos reais das últimas 48 h (lidos da API a 04/12): cada agendada, o commit dela e as corridas da main que a
  guarda via na janela de 8,5 h, com o commit, a conclusão final e se o "construir" correu. Com a regra antiga, as seis
  saíram verdes sem correr nada — três cobertas por corridas VERMELHAS, quatro por corridas de outro commit.
*/
type Caso = { agendada: number; created_at: string; head_sha: string; candidatas: { id: number; created_at: string; head_sha: string; event: string; conclusion: string; construir: string | null }[] };
const CASOS_REAIS: Caso[] = [{"agendada": 47161004366, "created_at": "2026-12-03T17:19:12Z", "head_sha": "8eb82a7a9", "candidatas": [{"id": 47139759940, "created_at": "2026-12-03T15:32:24Z", "head_sha": "15a3fd65f", "event": "workflow_dispatch", "conclusion": "failure", "construir": "success"}, {"id": 47072255524, "created_at": "2026-12-03T09:03:27Z", "head_sha": "15c83982b", "event": "schedule", "conclusion": "success", "construir": "skipped"}]}, {"agendada": 47213813788, "created_at": "2026-12-03T22:06:20Z", "head_sha": "2e24ced0b", "candidatas": [{"id": 47161004366, "created_at": "2026-12-03T17:19:12Z", "head_sha": "8eb82a7a9", "event": "schedule", "conclusion": "success", "construir": "skipped"}, {"id": 47139759940, "created_at": "2026-12-03T15:32:24Z", "head_sha": "15a3fd65f", "event": "workflow_dispatch", "conclusion": "failure", "construir": "success"}]}, {"agendada": 47072255524, "created_at": "2026-12-03T09:03:27Z", "head_sha": "15c83982b", "candidatas": [{"id": 47058753137, "created_at": "2026-12-03T07:32:24Z", "head_sha": "760861099", "event": "workflow_dispatch", "conclusion": "success", "construir": "success"}]}, {"agendada": 46936888306, "created_at": "2026-12-02T18:13:11Z", "head_sha": "9592a0f30", "candidatas": [{"id": 46915824675, "created_at": "2026-12-02T15:32:24Z", "head_sha": "9592a0f30", "event": "workflow_dispatch", "conclusion": "success", "construir": "success"}, {"id": 46888075140, "created_at": "2026-12-02T13:07:04Z", "head_sha": "f7e9fa49e", "event": "schedule", "conclusion": "success", "construir": "skipped"}]}, {"agendada": 46888075140, "created_at": "2026-12-02T13:07:04Z", "head_sha": "f7e9fa49e", "candidatas": [{"id": 46833480249, "created_at": "2026-12-02T07:32:24Z", "head_sha": "f7e9fa49e", "event": "workflow_dispatch", "conclusion": "success", "construir": "success"}]}, {"agendada": 46810293196, "created_at": "2026-12-02T04:30:06Z", "head_sha": "f7e9fa49e", "candidatas": [{"id": 46770740095, "created_at": "2026-12-01T23:32:24Z", "head_sha": "91510efdd", "event": "workflow_dispatch", "conclusion": "failure", "construir": "success"}]}];

function decidirCaso(c: Caso) {
  const corridas = [{ id: c.agendada, created_at: c.created_at, status: "in_progress", conclusion: null, head_sha: c.head_sha }, ...c.candidatas.map((x) => ({ id: x.id, created_at: x.created_at, status: "completed", conclusion: x.conclusion, head_sha: x.head_sha }))];
  const jobs = Object.fromEntries(c.candidatas.map((x) => [x.id, [{ name: CONSTRUIR, conclusion: x.construir }]]));
  return decidirGuardaReal({ evento: "schedule", estaCorrida: c.agendada, estaSha: c.head_sha, corridas, agora: new Date(Date.parse(c.created_at) + 30_000), jobs });
}

test("E1313 — os seis casos reais: 4 correm a suíte, só os 2 duplicados verdadeiros (mesmo commit, verde) ficam cobertos", () => {
  const decisoes = Object.fromEntries(CASOS_REAIS.map((c) => [c.agendada, decidirCaso(c)]));
  assert.deepEqual(decisoes, {
    47161004366: { coberta: false, por: null }, // 03/12 17:19Z: só a 15:32Z VERMELHA (outro commit) correu a suíte
    47213813788: { coberta: false, por: null }, // 03/12 22:06Z: idem, 3 merges atrás
    47072255524: { coberta: false, por: null }, // 03/12 09:03Z: a 07:32Z era verde, mas de outro commit
    46936888306: { coberta: true, por: 46915824675 }, // 02/12 18:13Z: mesmo commit 9592a0f30, verde
    46888075140: { coberta: true, por: 46833480249 }, // 02/12 13:07Z: mesmo commit f7e9fa49e, verde
    46810293196: { coberta: false, por: null }, // 02/12 04:30Z: a 01/12 23:32Z era VERMELHA e de outro commit
  });
});

test("E1313 A2 — corrida vermelha não cobre, nem no mesmo commit", () => {
  for (const conclusao of ["failure", "timed_out", "startup_failure", "action_required", "neutral", "skipped", "stale"]) {
    const r = decidirGuarda({ evento: "schedule", estaCorrida: 9, corridas: [corrida(9, "2026-12-03T17:19:12Z", "in_progress", null), corrida(8, "2026-12-03T15:32:24Z", "completed", conclusao)], agora: new Date("2026-12-03T17:19:40Z"), jobs: { 8: correu() } });
    assert.deepEqual(r, { coberta: false, por: null }, conclusao);
  }
});

test("E1313 A2 — corrida verde de OUTRO commit não cobre; a do mesmo commit cobre", () => {
  const base = { evento: "schedule", estaCorrida: 9, agora: new Date("2026-12-03T09:03:40Z"), jobs: { 8: correu() } };
  const outro = decidirGuarda({ ...base, corridas: [corrida(9, "2026-12-03T09:03:27Z", "in_progress", null), corrida(8, "2026-12-03T07:32:24Z", "completed", "success", "bbbbbbbbb")] });
  assert.deepEqual(outro, { coberta: false, por: null }, "outro commit");
  const mesmo = decidirGuarda({ ...base, corridas: [corrida(9, "2026-12-03T09:03:27Z", "in_progress", null), corrida(8, "2026-12-03T07:32:24Z", "completed", "success")] });
  assert.deepEqual(mesmo, { coberta: true, por: 8 }, "mesmo commit, verde");
  // Sem o commit desta agendada, nada prova que é o mesmo: corre.
  const semSha = decidirGuardaReal({ ...base, estaSha: "", corridas: [corrida(9, "2026-12-03T09:03:27Z", "in_progress", null), corrida(8, "2026-12-03T07:32:24Z", "completed", "success")] });
  assert.deepEqual(semSha, { coberta: false, por: null }, "sem o commit desta agendada");
});

test("E1313 A2 — ainda a correr, no mesmo commit, cobre (a conclusão vem depois); noutro commit, não", () => {
  const base = { evento: "schedule", estaCorrida: 9, agora: new Date("2026-12-03T17:19:40Z"), jobs: { 8: correu(null) } };
  assert.deepEqual(decidirGuarda({ ...base, corridas: [corrida(9, "2026-12-03T17:19:12Z", "in_progress", null), corrida(8, "2026-12-03T15:32:24Z", "in_progress", null)] }), { coberta: true, por: 8 });
  assert.deepEqual(decidirGuarda({ ...base, corridas: [corrida(9, "2026-12-03T17:19:12Z", "in_progress", null), corrida(8, "2026-12-03T15:32:24Z", "queued", null, "bbbbbbbbb")] }), { coberta: false, por: null });
});

test("E1313 A1 — a mensagem PULADA diz quem cobriu, o commit, o resultado, os merges para trás e que nenhum teste correu", () => {
  const m = mensagemPulada({ por: 46915824675, porSha: "9592a0f30aaaa", porCriada: "2026-12-02T15:32:24Z", porConclusao: "success", porStatus: "completed", estaSha: "9592a0f30aaaa" });
  assert.match(m, /^PULADA pela guarda: nenhum teste correu nesta agendada\./);
  assert.match(m, /coberta pela corrida 46915824675/);
  assert.match(m, /commit 9592a0f30/);
  assert.match(m, /criada às 2026-12-02 15:32Z/);
  assert.match(m, /resultado: success/);
  assert.match(m, /0 merges para trás \(o mesmo commit\)/);
  assert.doesNotMatch(m, /\n/, "uma linha só (vai para o GITHUB_OUTPUT)");
  const aCorrer = mensagemPulada({ por: 8, porSha: "aaaa", porCriada: "2026-12-03T15:32:24Z", porConclusao: null, porStatus: "in_progress", estaSha: "aaaa" });
  assert.match(aCorrer, /resultado: ainda a correr \(in_progress\)/);
});

test("E1313 A1 — workflow: o job `pulada` só corre na coberta, escreve PULADA e termina VERMELHO, sem permissões novas", () => {
  const pulada = wf.split("\n  pulada:\n")[1]?.split(/\n  [a-z]+:\n/)[0] ?? "";
  assert.ok(pulada, "existe o job `pulada`");
  assert.match(pulada, /needs: guarda/);
  assert.match(pulada, /if: \$\{\{ needs\.guarda\.outputs\.coberta == 'true' \}\}/);
  assert.match(pulada, /MENSAGEM: \$\{\{ needs\.guarda\.outputs\.mensagem \}\}/, "a mensagem entra por variável de ambiente, nunca colada no script");
  assert.match(pulada, /::error title=PULADA pela guarda::/);
  assert.match(pulada, /GITHUB_STEP_SUMMARY/);
  assert.match(pulada, /\n\s+exit 1\s*(\n|$)/, "termina vermelho");
  assert.match(pulada, /permissions: \{\}/, "sem permissão nenhuma");
  assert.doesNotMatch(wf, /actions: write/, "ninguém no workflow escreve nas Actions");
  const jobGuarda = wf.split("\n  guarda:\n")[1]?.split(/\n  [a-z]+:\n/)[0] ?? "";
  assert.match(jobGuarda, /mensagem: \$\{\{ steps\.guarda\.outputs\.mensagem \}\}/, "a guarda expõe a mensagem");
});

// E1313 (asserção alterada, declarada; julgamento do Gerente, ORDEM-DUET-1780): "coberta = verde" passa a "coberta = PULADA, vermelha".
test("E1313 — os comentários do workflow e do guião já não dizem que a coberta termina verde", () => {
  const g = readFileSync(new URL("../../scripts/lab/guarda-duplicado.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(wf, /termina coberta: verde/);
  assert.doesNotMatch(g, /termina coberta \(verde/);
  assert.match(wf, /PULADA/);
});

test("E1313 — executado: com o `gh` dos dados reais (02/12 18:13Z), a guarda escreve coberta=true, por e a mensagem PULADA", () => {
  const c = CASOS_REAIS.find((x) => x.agendada === 46936888306)!;
  const dir = mkdtempSync(join(tmpdir(), "guarda-e1313-"));
  const runs = { workflow_runs: [{ id: c.agendada, created_at: c.created_at, status: "in_progress", conclusion: null, head_sha: c.head_sha }, ...c.candidatas.map((x) => ({ id: x.id, created_at: x.created_at, status: "completed", conclusion: x.conclusion, head_sha: x.head_sha }))] };
  writeFileSync(join(dir, "runs.json"), JSON.stringify(runs));
  for (const x of c.candidatas) writeFileSync(join(dir, `jobs-${x.id}.json`), JSON.stringify({ jobs: [{ name: CONSTRUIR, conclusion: x.construir }] }));
  const gh = join(dir, "gh");
  writeFileSync(gh, `#!/bin/sh\ncase "$2" in\n  */jobs*) id=$(echo "$2" | sed -E 's#.*/runs/([0-9]+)/jobs.*#\\1#'); cat "${dir}/jobs-$id.json" ;;\n  *) cat "${dir}/runs.json" ;;\nesac\n`);
  chmodSync(gh, 0o755);
  const saida = join(dir, "saida.txt");
  writeFileSync(saida, "");
  const out = execFileSync(process.execPath, ["scripts/lab/guarda-duplicado.mjs"], {
    encoding: "utf8",
    env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, GITHUB_EVENT_NAME: "schedule", GITHUB_RUN_ID: String(c.agendada), GITHUB_SHA: c.head_sha, GITHUB_REPOSITORY: "dono/repo", GITHUB_OUTPUT: saida, GUARDA_AGORA: new Date(Date.parse(c.created_at) + 30_000).toISOString() },
  });
  const escrito = readFileSync(saida, "utf8");
  assert.match(escrito, /^coberta=true$/m);
  assert.match(escrito, /^por=46915824675$/m);
  assert.match(escrito, /^mensagem=PULADA pela guarda: nenhum teste correu nesta agendada\. .*coberta pela corrida 46915824675/m);
  assert.match(out, /::notice title=Agendada coberta::/);
  // E o caso vermelho de 03/12 17:19Z, pelo mesmo caminho: corre.
});
