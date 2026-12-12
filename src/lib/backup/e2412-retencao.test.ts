/*
  E2412 — o backup noturno falhava todos os dias na etapa de RETENÇÃO (10/12 e a repetição de 11/12) só com "código 1",
  sem dizer qual ação nem porquê: o rclone escreve só no log privado (apagado no fim) e o `set -e` derrubava a etapa na
  primeira ação que falhasse, sem nenhuma linha no log da Action. A 10/12 foi a 1.ª vez que o plano pediu para podar
  uma pasta de removidos (storage/removidos/2026-11-09/ passou dos 30 dias); cópias e remoções já tinham corrido 40+ vezes.
  Mede scripts/backup/retencao.sh com um rclone falso (e2412-harness/rclone-falso.sh):
   1. a ação que falha aparece no log com o tipo, a data, o código do rclone e o motivo curto da API (sem caminho nem nome);
   2. uma falha não impede as outras ações (a poda dos manifestos continua);
   3. se uma CÓPIA para semanal/mensal falha, nenhuma cópia do banco é apagada nessa noite (nunca perder a única cópia);
   4. com falha, a etapa continua a terminar com erro (o alarme não se cala); sem falha, tudo igual a antes.
  Roda: node --test src/lib/backup/e2412-retencao.test.ts
*/
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const FALSO_BIN = join(RAIZ, "src/lib/backup/e2412-harness/rclone-falso.sh");
const HOJE = "2026-12-10";
const DUMP = "2026-12-10_1952.dump";
const LINHA_DRIVE =
  "2026/12/10 22:56:01 ERROR : c3fp0q8kq2fl4h5n1r0e/dkh7sd3k2l: Failed to purge: googleapi: Error 403: The user does not have sufficient permissions for this file., insufficientFilePermissions";

const dias = (de: string, ate: string) => {
  const r: string[] = [];
  for (let t = Date.parse(`${de}T12:00:00Z`); t <= Date.parse(`${ate}T12:00:00Z`); t += 86_400_000) r.push(new Date(t).toISOString().slice(0, 10));
  return r;
};

/** As pastas como estavam no Drive a 10/12: diárias de 26/11 a hoje, semanais e mensais já copiadas, removidos desde 9/11. */
function cenario(extra: { semanal?: string[] } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "e2412-"));
  const falso = join(dir, "falso");
  const trab = join(dir, "trab");
  spawnSync("mkdir", ["-p", falso, trab]);
  writeFileSync(join(falso, "diario.txt"), dias("2026-11-26", HOJE).map((d) => (d === HOJE ? DUMP : `${d}_2000.dump`)).join("\n") + "\n");
  writeFileSync(join(falso, "semanal.txt"), (extra.semanal ?? ["2026-11-08_1831.dump", "2026-11-15_2000.dump", "2026-11-22_2000.dump", "2026-11-29_2000.dump", "2026-12-06_2000.dump"]).join("\n") + "\n");
  writeFileSync(join(falso, "mensal.txt"), ["2026-11-08_1831.dump", "2026-12-01_2000.dump"].join("\n") + "\n");
  // ASSERÇÃO ALTERADA (decisão do Gerente no #4579): o manifesto de um dia cuja cópia ainda existe já não sai na mesma
  // noite; o de 1/10 (sem cópia em pasta nenhuma) é o que a poda apaga.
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

const semLixo = (saida: string) => {
  assert.doesNotMatch(saida, /cripto:|VivaNomads|googleapi|sufficient permissions|c3fp0q8kq2fl4h5n1r0e/, "nada de caminho, nome cifrado ou mensagem crua");
};

test("sem falhas: o plano corre todo e o resumo é o de sempre (código 0)", () => {
  const r = correr(cenario());
  assert.equal(r.codigo, 0, r.saida);
  assert.ok(r.chamadas.includes("deletefile cripto:VivaNomads-Backup/banco/diario/2026-11-26_2000.dump"));
  assert.ok(r.chamadas.includes("purge cripto:VivaNomads-Backup/storage/removidos/2026-11-09/"));
  assert.ok(r.chamadas.includes("purge cripto:VivaNomads-Backup/storage/removidos/2026-11-10/") === false, "11-10 ainda não passou dos 30 dias");
  assert.ok(r.chamadas.includes("deletefile cripto:VivaNomads-Backup/manifestos/2026-10-01.json"));
  assert.ok(!r.chamadas.includes("deletefile cripto:VivaNomads-Backup/manifestos/2026-11-26.json"), "a cópia de 26/11 ainda existia ao planear");
  assert.match(r.saida, /retenção: 0 cópia\(s\) para semanal\/mensal, 2 arquivo\(s\) podado\(s\), 1 pasta\(s\) de removidos podada\(s\)/);
  assert.doesNotMatch(r.saida, /::error::/);
});

test("10/12: a poda de removidos falha → o log diz qual ação, o código e o motivo do Drive; as outras ações correm", () => {
  const r = correr(cenario(), { FALHAR: "purge", LINHA_ERRO: LINHA_DRIVE });
  assert.notEqual(r.codigo, 0, "a etapa continua a falhar: o alarme não se cala");
  assert.match(r.saida, /::error::Retenção: purgar-removidos 2026-11-09 falhou \(rclone saiu com o código 1; Drive: 403 insufficientFilePermissions\)\./);
  assert.ok(r.chamadas.includes("deletefile cripto:VivaNomads-Backup/manifestos/2026-10-01.json"), "a poda dos manifestos corre depois da falha");
  assert.match(r.saida, /retenção: 0 cópia\(s\) para semanal\/mensal, 2 arquivo\(s\) podado\(s\), 0 pasta\(s\) de removidos podada\(s\), 1 ação\(ões\) com falha/);
  assert.match(r.saida, /::error::Retenção incompleta: 1 ação\(ões\) falharam \(acima\)\./);
  semLixo(r.saida);
});

test("sem a linha da API no log: diz o código e que o Drive não deu motivo", () => {
  const r = correr(cenario(), { FALHAR: "purge" });
  assert.match(r.saida, /::error::Retenção: purgar-removidos 2026-11-09 falhou \(rclone saiu com o código 1; sem motivo da API no log\)\./);
  semLixo(r.saida);
});

test("a cópia para a semanal falha → nenhuma cópia do banco é apagada nessa noite (nunca perder a única)", () => {
  // Sem a semanal de 29/11 na pasta semanal: o plano copia-a da diária antes de apagar diárias.
  const r = correr(cenario({ semanal: ["2026-11-08_1831.dump", "2026-11-15_2000.dump", "2026-11-22_2000.dump", "2026-12-06_2000.dump"] }), { FALHAR: "copyto" });
  assert.notEqual(r.codigo, 0);
  assert.match(r.saida, /::error::Retenção: copiar 2026-11-29 para semanal falhou \(rclone saiu com o código 1; sem motivo da API no log\)\./);
  assert.equal(r.chamadas.filter((c) => /^deletefile cripto:VivaNomads-Backup\/banco\//.test(c)).length, 0, "nenhuma cópia do banco apagada");
  // ASSERÇÃO ALTERADA (decisão do Gerente no #4579): agora NADA se apaga nessa noite, não só as cópias do banco.
  assert.match(r.saida, /nada se apagou nesta noite: uma cópia para semanal\/mensal falhou/);
  semLixo(r.saida);
});

test("copia.sh chama a retenção pelo script próprio, na etapa 'retenção'", () => {
  const c = readFileSync(join(RAIZ, "scripts/backup/copia.sh"), "utf8");
  assert.match(c, /etapa "retenção"\nbash "\$RAIZ\/scripts\/backup\/retencao\.sh" "\$HOJE" "\$DUMP"\n/);
});
