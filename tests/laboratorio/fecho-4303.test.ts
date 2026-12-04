/*
  Fecho da Pista 3 (mordida do PR 4303, E1278, cabeça 9d1842851).
  F-G4/G5: com a opção (a), o teste "manual e push nunca são barrados" deixou de ter dentes — a candidata dele não traz
          jobs, por isso não cobriria nada de qualquer maneira. Aqui a candidata CORREU a suíte: a agendada fica coberta,
          a manual e o push não.
  F-G12 (ORDEM-DUET 1617, pela consequência, não pela forma): um construir com outro nome, ou ausente, deixa a candidata
         NÃO coberta e a agendada corre; o nome de hoje, a correr ou falhado, cobre.
  F-G7/X2: a CLI executada com um gh falso: pede as corridas SÓ da main, lê os jobs da candidata, não conta a própria
           corrida (mesmo com o construir dela listado como a correr) e escreve coberta=true pela candidata certa.
  E1313 (massa alterada, declarada; ORDEM-DUET-1780, A2): a guarda só aceita a candidata do MESMO commit — a massa passa
  a trazer o head_sha (o mesmo desta agendada) e a CLI recebe o GITHUB_SHA. A decisão de cada caso não muda.
  Roda: node --test tests/laboratorio/fecho-4303.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync, chmodSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decidirGuarda as decidirGuardaReal } from "../../scripts/lab/guarda-duplicado.mjs";

const agora = new Date("2026-12-01T16:00:00Z");
const SHA = "aaaaaaaaa";
const corrida = (id: number, criada: string, status = "completed", conclusion: string | null = "success") => ({ id, created_at: criada, status, conclusion, head_sha: SHA });
const decidirGuarda = (o: { evento: string; estaCorrida: number; corridas: unknown[]; agora: Date; jobs?: Record<string, unknown> }) =>
  decidirGuardaReal({ estaSha: SHA, ...o });
// O nome de hoje do job de construir (ORDEM-DUET 1617: a forma não se prende; uma mudança de nome falha para o lado de correr).
const NOME_CONSTRUIR = "construir (build único e listagem)";

test("F-G4/G5: com uma candidata que CORREU a suíte, a agendada fica coberta; a manual e o push não", () => {
  const corridas = [corrida(8, "2026-12-01T12:00:00Z")];
  const jobs = { 8: [{ name: NOME_CONSTRUIR, conclusion: "success" }] };
  assert.deepEqual(decidirGuarda({ evento: "schedule", estaCorrida: 9, corridas, agora, jobs }), { coberta: true, por: 8 });
  for (const evento of ["workflow_dispatch", "push"]) assert.deepEqual(decidirGuarda({ evento, estaCorrida: 9, corridas, agora, jobs }), { coberta: false, por: null }, evento);
});

test("F-G12 (ORDEM-DUET 1617, pela consequência): o construir com outro nome, ou ausente, NÃO cobre — a agendada corre", () => {
  const corridas = [corrida(8, "2026-12-01T12:00:00Z")];
  for (const jobs8 of [[{ name: "construcao (build único e listagem)", conclusion: "success" }], [{ name: "laboratorio (fatia 1/25)", conclusion: "success" }], []])
    assert.deepEqual(decidirGuarda({ evento: "schedule", estaCorrida: 9, corridas, agora, jobs: { 8: jobs8 } }), { coberta: false, por: null }, JSON.stringify(jobs8));
  // E o nome de hoje, a correr ou falhado, cobre; saltado não (o G11 declarado).
  for (const [conclusion, coberta] of [[null, true], ["failure", true], ["skipped", false]] as const)
    assert.equal(decidirGuarda({ evento: "schedule", estaCorrida: 9, corridas, agora, jobs: { 8: [{ name: NOME_CONSTRUIR, conclusion }] } }).coberta, coberta, String(conclusion));
});

test("F-G7/X2: a CLI pede só as corridas da main, lê os jobs, não se conta a si própria e escreve a candidata certa", () => {
  const dir = mkdtempSync(join(tmpdir(), "fecho-4303-"));
  const registo = join(dir, "pedidos.txt");
  const agoraIso = new Date(Date.now() - 3_600_000).toISOString();
  const corridas = { workflow_runs: [corrida(9, new Date(Date.now() - 60_000).toISOString(), "in_progress", null), corrida(8, agoraIso)] };
  const jobs9 = { jobs: [{ name: NOME_CONSTRUIR, conclusion: null }] };
  const jobs8 = { jobs: [{ name: NOME_CONSTRUIR, conclusion: "success" }] };
  writeFileSync(join(dir, "c.json"), JSON.stringify(corridas));
  writeFileSync(join(dir, "j9.json"), JSON.stringify(jobs9));
  writeFileSync(join(dir, "j8.json"), JSON.stringify(jobs8));
  const gh = join(dir, "gh");
  writeFileSync(gh, `#!/bin/sh\necho "$2" >> ${registo}\ncase "$2" in\n  *actions/workflows/*) cat ${dir}/c.json ;;\n  *runs/9/jobs*) cat ${dir}/j9.json ;;\n  *runs/8/jobs*) cat ${dir}/j8.json ;;\n  *) exit 1 ;;\nesac\n`);
  chmodSync(gh, 0o755);
  const saida = join(dir, "saida.txt");
  writeFileSync(saida, "");
  execFileSync(process.execPath, ["scripts/lab/guarda-duplicado.mjs"], {
    encoding: "utf8",
    env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, GITHUB_EVENT_NAME: "schedule", GITHUB_RUN_ID: "9", GITHUB_SHA: SHA, GITHUB_REPOSITORY: "dono/repo", GITHUB_OUTPUT: saida },
  });
  const pedidos = readFileSync(registo, "utf8").trim().split("\n");
  assert.match(pedidos[0], /actions\/workflows\/laboratorio\.yml\/runs\?branch=main&/, "só a main");
  assert.ok(!pedidos.some((p) => /runs\/9\/jobs/.test(p)), "a própria corrida não é candidata");
  assert.ok(pedidos.some((p) => /runs\/8\/jobs/.test(p)), "lê os jobs da candidata");
  assert.match(readFileSync(saida, "utf8"), /^coberta=true$/m);
  assert.match(readFileSync(saida, "utf8"), /^por=8$/m);
});
