/* Roda: node --test tests/teste/e1347-pastas-temporarias.test.ts
  E1347 (ORDEM-DUET-1981) — dois testes deixavam uma pasta temporária por caso, a cada corrida, sem a apagar: o da
  referência da base de dados (e1290-ref-db, prefixo "e1290-") e o da base declarada das migrações (base-declarada,
  prefixo "e1270-", 78 por corrida). Numa máquina que corre a suíte muitas vezes juntaram ~21 mil pastas e encheram o
  disco a meio das mordidas da Pista 3.
  A trava corre cada um dos dois num processo à parte, com uma pasta temporária só sua (TMPDIR), e exige que no fim
  ela esteja vazia: o teste passa E não deixa nada para trás.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const OS_DOIS = ["tests/teste/e1290-ref-db.test.ts", "tests/migracoes/base-declarada.test.ts"];

for (const arquivo of OS_DOIS) {
  test(`E1347 — ${arquivo} passa e não deixa pastas temporárias`, () => {
    const propria = mkdtempSync(join(tmpdir(), "e1347-"));
    try {
      const r = spawnSync(process.execPath, [...process.execArgv, "--test", "--test-reporter=tap", "--no-warnings", arquivo], {
        // O ambiente inteiro, com a pasta temporária própria por cima. Sem NODE_TEST_CONTEXT (undefined não passa ao
        // filho): herdado do --test de fora, o --test de dentro não corre nada e sai 0 (falso verde).
        env: { ...process.env, NODE_TEST_CONTEXT: undefined, TMPDIR: propria, TMP: propria, TEMP: propria },
        encoding: "utf8",
        timeout: 180_000,
      });
      assert.equal(r.status, 0, `${arquivo} falhou:\n${r.stdout}\n${r.stderr}`);
      // TAP pedido de propósito: no Node 23+ o repórter por omissão é o spec ("ℹ tests N"), e a contagem viria 0.
      const corridos = Number(r.stdout.match(/^# tests (\d+)$/m)?.[1] ?? 0);
      assert.ok(corridos > 0, `${arquivo}: o processo à parte correu os testes (veio: ${corridos})`);
      assert.deepEqual(readdirSync(propria), [], `${arquivo} deixou na pasta temporária: ${readdirSync(propria).join(", ")}`);
    } finally {
      rmSync(propria, { recursive: true, force: true });
    }
  });
}
