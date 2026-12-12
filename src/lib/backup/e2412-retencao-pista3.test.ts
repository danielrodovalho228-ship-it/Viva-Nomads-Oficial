/*
  Pista 3 — mordida do #4579 (E2412). Mata os sobreviventes da etapa de retenção que o teste do autor deixa vivos:
  remoção (banco e manifesto) chamada sem o executar, rótulo com nome ou caminho, motivo lido do log inteiro (erro de
  outra etapa) e a guarda do dump de hoje. Roda: node --test src/lib/backup/e2412-retencao-pista3.test.ts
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


// Pista 3 (mordida do #4579): os caminhos que o teste do autor não exercita.

test("pista3: a remoção falha (diária e manifesto) → cada uma aparece com tipo e data, sem caminho; a purga corre; etapa falha", () => {
  const r = correr(cenario(), { FALHAR: "deletefile", LINHA_ERRO: LINHA_DRIVE });
  assert.notEqual(r.codigo, 0, r.saida);
  assert.match(r.saida, /::error::Retenção: apagar 2026-11-26 de diario falhou \(rclone saiu com o código 1; Drive: 403 insufficientFilePermissions\)\./);
  assert.match(r.saida, /::error::Retenção: apagar-manifesto 2026-10-01 falhou \(rclone saiu com o código 1; Drive: 403 insufficientFilePermissions\)\./);
  assert.ok(r.chamadas.includes("purge cripto:VivaNomads-Backup/storage/removidos/2026-11-09/"), "a purga corre depois das remoções que falharam");
  assert.match(r.saida, /retenção: 0 cópia\(s\) para semanal\/mensal, 0 arquivo\(s\) podado\(s\), 1 pasta\(s\) de removidos podada\(s\), 2 ação\(ões\) com falha/);
  semLixo(r.saida);
});

test("pista3: um erro antigo no log do rclone (de outra etapa) não vira o motivo da falha de agora", () => {
  const c = cenario();
  writeFileSync(join(c.trab, "rclone.log"), LINHA_DRIVE + "\n");
  const r = correr(c, { FALHAR: "purge" });
  assert.match(r.saida, /::error::Retenção: purgar-removidos 2026-11-09 falhou \(rclone saiu com o código 1; sem motivo da API no log\)\./);
  semLixo(r.saida);
});

test("pista3: o dump de hoje não está na pasta diária → a etapa para antes de qualquer remoção", () => {
  const c = cenario();
  writeFileSync(join(c.falso, "diario.txt"), "2026-12-09_2000.dump\n");
  const r = correr(c);
  assert.notEqual(r.codigo, 0);
  assert.match(r.saida, /::error::O dump de hoje não aparece na pasta diária depois do envio\./);
  assert.equal(r.chamadas.filter((x) => /^(deletefile|purge|copyto) /.test(x)).length, 0, "nada copiado nem apagado");
});
