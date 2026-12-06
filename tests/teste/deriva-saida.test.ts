/*
  O truncamento da saída da deriva (t1826 A4): no laboratório, a CLI scripts/teste/deriva.mjs saiu com 1 mas o stderr
  chegou cortado (246, 672, 764, 787, 812, 900, 904 de 905 linhas) — reproduzido no Postgres local (1 em 15 corridas, 264
  linhas). A causa: process.exit(1) logo a seguir a centenas de console.error; com o pipe cheio, as escritas ficam em
  fila e o process.exit corta-as. A CLI tem de sair pelo process.exitCode, deixando a fila escoar.
    D1  executado, com o stderr a escrever em diferido (um pipe cheio) e o banco vazio: sai com 1 e TODAS as diferenças
        chegam, a última incluída;
    D2  executado, sem a variável do banco: sai com 1 e a mensagem chega.
  Roda: node --test tests/teste/deriva-saida.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { compararDeriva, estadoEsperado } from "../../scripts/teste/deriva.mjs";

const VAZIO = { registos: [], funcoes: [], gatilhos: [], politicas: [] };

function correr(env: Record<string, string>) {
  return spawnSync(process.execPath, ["--import", "./tests/teste/deriva-saida-falsos.mjs", "scripts/teste/deriva.mjs"], {
    env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", ...env } as unknown as NodeJS.ProcessEnv,
    encoding: "utf8",
    timeout: 60000,
    maxBuffer: 64 * 1024 * 1024,
  });
}

test("D1 — com o pipe cheio, sai com 1 e todas as diferenças chegam", () => {
  const esperadas = (compararDeriva({ repo: estadoEsperado("."), banco: VAZIO }) as string[]).map((x) => `✗ ${x}`);
  assert.ok(esperadas.length > 100, `o banco vazio dá centenas de diferenças (${esperadas.length})`);
  const r = correr({ TESTE_SUPABASE_DB_URL: "postgresql://falso@127.0.0.1:1/x" });
  assert.equal(r.status, 1, r.stderr.slice(0, 500));
  const linhas = r.stderr.trim().split("\n");
  assert.equal(linhas.length, esperadas.length, `chegaram ${linhas.length} de ${esperadas.length} linhas`);
  assert.equal(linhas.at(-1), esperadas.at(-1), "a última diferença chega");
});

test("D2 — sem a variável do banco: sai com 1 e a mensagem chega", () => {
  const r = correr({});
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim(), "✗ Falta TESTE_SUPABASE_DB_URL.");
});
