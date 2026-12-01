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
  Roda: node --test tests/laboratorio/lab-guarda-agendado.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync, chmodSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decidirGuarda, JANELA_HORAS } from "../../scripts/lab/guarda-duplicado.mjs";

const wf = readFileSync(new URL("../../.github/workflows/laboratorio.yml", import.meta.url), "utf8");
const agora = new Date("2026-11-19T16:35:30Z");
const corrida = (id: number, criada: string, status = "completed", conclusao: string | null = "failure") => ({ id, created_at: criada, status, conclusion: conclusao });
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
