/*
  E2412 (#4579) — decisão do Gerente sobre a dúvida dos manifestos:
   1. se a cópia SEMANAL ou MENSAL falhar, NADA se apaga nessa noite: nem cópias do banco, nem manifestos, nem pastas de
      removidos (antes só as cópias do banco esperavam; manifestos e removidos eram podados na mesma);
   2. o manifesto com a impressão digital de uma cópia que existe nunca se apaga enquanto a cópia existir — mesmo que a
      própria cópia esteja no plano para sair nessa noite (o manifesto só sai na noite DEPOIS de a cópia ter saído).
  Mede o plano puro (planoRetencao) e scripts/backup/retencao.sh com o rclone falso (e2412-harness/rclone-falso.sh).
  Roda: node --test src/lib/backup/e2412-decisao-gerente.test.ts
*/
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { planoRetencao } from "./retencao.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const FALSO_BIN = join(RAIZ, "src/lib/backup/e2412-harness/rclone-falso.sh");
const HOJE = "2026-12-10";
const DUMP = "2026-12-10_1952.dump";

const dias = (de: string, ate: string) => {
  const r: string[] = [];
  for (let t = Date.parse(`${de}T12:00:00Z`); t <= Date.parse(`${ate}T12:00:00Z`); t += 86_400_000) r.push(new Date(t).toISOString().slice(0, 10));
  return r;
};
const SEMANAIS = ["2026-11-08_1831.dump", "2026-11-15_2000.dump", "2026-11-22_2000.dump", "2026-11-29_2000.dump", "2026-12-06_2000.dump"];
const MENSAIS = ["2026-11-08_1831.dump", "2026-12-01_2000.dump"];

function cenario(extra: { semanal?: string[]; mensal?: string[] } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "e2412g-"));
  const falso = join(dir, "falso");
  const trab = join(dir, "trab");
  spawnSync("mkdir", ["-p", falso, trab]);
  writeFileSync(join(falso, "diario.txt"), dias("2026-11-26", HOJE).map((d) => (d === HOJE ? DUMP : `${d}_2000.dump`)).join("\n") + "\n");
  writeFileSync(join(falso, "semanal.txt"), (extra.semanal ?? SEMANAIS).join("\n") + "\n");
  writeFileSync(join(falso, "mensal.txt"), (extra.mensal ?? MENSAIS).join("\n") + "\n");
  writeFileSync(join(falso, "manifestos.txt"), ["2026-10-01.json", ...dias("2026-11-26", HOJE).map((d) => `${d}.json`)].join("\n") + "\n");
  writeFileSync(join(falso, "removidos.txt"), ["2026-11-09/", "2026-11-10/", "2026-12-01/"].join("\n") + "\n");
  writeFileSync(join(falso, "chamadas.txt"), "");
  return { falso, trab };
}

function correr(c: { falso: string; trab: string }, env: Record<string, string> = {}) {
  const r = spawnSync("bash", [join(RAIZ, "scripts/backup/retencao.sh"), HOJE, DUMP], {
    encoding: "utf8",
    env: { ...process.env, BACKUP_TRAB: c.trab, RCLONE_BIN: FALSO_BIN, FALSO: c.falso, GITHUB_ACTIONS: "", ...env },
  });
  const chamadas = existsSync(join(c.falso, "chamadas.txt")) ? readFileSync(join(c.falso, "chamadas.txt"), "utf8").split("\n").filter(Boolean) : [];
  return { codigo: r.status, saida: r.stdout + r.stderr, chamadas };
}
const remocoes = (chamadas: string[]) => chamadas.filter((c) => /^(deletefile|purge|delete|rmdir|rmdirs) /.test(c));

test("G1 a cópia SEMANAL falha → nada se apaga nessa noite: nem banco, nem manifestos, nem removidos", () => {
  const r = correr(cenario({ semanal: SEMANAIS.filter((n) => !n.startsWith("2026-11-29")) }), { FALHAR: "copyto" });
  assert.notEqual(r.codigo, 0, "o alarme não se cala");
  assert.match(r.saida, /::error::Retenção: copiar 2026-11-29 para semanal falhou/);
  assert.deepEqual(remocoes(r.chamadas), [], "nenhuma remoção");
  assert.match(r.saida, /nada se apagou nesta noite: uma cópia para semanal\/mensal falhou/);
});

test("G2 a cópia MENSAL falha → nada se apaga nessa noite", () => {
  const r = correr(cenario({ mensal: ["2026-11-08_1831.dump"] }), { FALHAR: "copyto" });
  assert.notEqual(r.codigo, 0);
  assert.match(r.saida, /::error::Retenção: copiar 2026-12-01 para mensal falhou/);
  assert.deepEqual(remocoes(r.chamadas), []);
  assert.match(r.saida, /nada se apagou nesta noite/);
});

test("G3 com as cópias em dia, a poda corre como antes (manifestos, removidos e banco)", () => {
  const r = correr(cenario());
  assert.equal(r.codigo, 0, r.saida);
  assert.ok(r.chamadas.includes("purge cripto:VivaNomads-Backup/storage/removidos/2026-11-09/"));
  assert.ok(r.chamadas.includes("deletefile cripto:VivaNomads-Backup/manifestos/2026-10-01.json"), "manifesto sem cópia nenhuma: sai");
  assert.doesNotMatch(r.saida, /nada se apagou/);
});

test("G4 o manifesto de um dia cuja cópia EXISTE nunca entra no plano, nem na noite em que a cópia sai", () => {
  // 26/11 e 27/11 saem das diárias hoje (fora dos 14 dias, não são domingo nem dia 1): os manifestos ficam até à noite seguinte.
  const diario = dias("2026-11-26", HOJE).map((d) => (d === HOJE ? DUMP : `${d}_2000.dump`));
  const manifestos = ["2026-10-01.json", "2026-11-26.json", "2026-11-27.json", "2026-11-29.json", "2026-12-01.json"];
  const plano = planoRetencao(HOJE, { diario, semanal: SEMANAIS, mensal: MENSAIS }, manifestos, []);
  assert.ok(plano.includes("apagar diario 2026-11-26_2000.dump"), "a cópia sai hoje");
  assert.ok(!plano.includes("apagar-manifesto 2026-11-26.json"), "o manifesto dela fica enquanto ela existir");
  assert.ok(!plano.includes("apagar-manifesto 2026-11-27.json"));
  assert.ok(!plano.some((l) => /apagar-manifesto 2026-1[12]-(29|01)\.json/.test(l)), "semanal e mensal mantidas");
  assert.ok(plano.includes("apagar-manifesto 2026-10-01.json"), "dia sem cópia em pasta nenhuma: sai");
  // Na noite seguinte, já sem a cópia de 26/11: o manifesto sai.
  const amanha = planoRetencao("2026-12-11", { diario: diario.filter((n) => !n.startsWith("2026-11-26") && !n.startsWith("2026-11-27")), semanal: SEMANAIS, mensal: MENSAIS }, manifestos, []);
  assert.ok(amanha.includes("apagar-manifesto 2026-11-26.json"));
});

test("G5 uma cópia que existe em QUALQUER pasta (mesmo fora das regras) segura o manifesto dela", () => {
  const plano = planoRetencao(HOJE, { diario: [DUMP], semanal: ["2026-09-06_2000.dump"], mensal: ["2026-08-01_2000.dump"] }, ["2026-09-06.json", "2026-08-01.json", "2026-07-01.json"], []);
  assert.ok(plano.includes("apagar semanal 2026-09-06_2000.dump") && plano.includes("apagar mensal 2026-08-01_2000.dump"), "as cópias velhas saem");
  assert.ok(!plano.includes("apagar-manifesto 2026-09-06.json") && !plano.includes("apagar-manifesto 2026-08-01.json"), "os manifestos delas ficam esta noite");
  assert.ok(plano.includes("apagar-manifesto 2026-07-01.json"));
});

test("G6 a remoção de uma cópia do banco falha → o manifesto dela não sai (ela continua a existir)", () => {
  const c = cenario();
  writeFileSync(join(c.falso, "manifestos.txt"), ["2026-11-26.json", "2026-11-27.json"].join("\n") + "\n");
  const r = correr(c, { FALHAR: "deletefile" });
  assert.notEqual(r.codigo, 0);
  assert.ok(!r.chamadas.some((l) => /manifestos\/2026-11-2[67]\.json/.test(l)), "o manifesto da cópia que ficou não é apagado");
});
