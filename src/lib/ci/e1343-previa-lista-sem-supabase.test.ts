import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";

/*
  E1343 — a prévia corre sem o endereço do Supabase (o secret chega VAZIO, não ausente). Uma spec que rebenta ao ser
  carregada (ex.: `new URL(URL_SUPABASE ?? …)` com "" — o `??` não apanha a string vazia) aborta a recolha inteira do
  Playwright, e a prévia passa a correr 0 testes em todos os PRs ("E2E INCOMPLETO: 0 de 0"). Esta trava lista TODAS as
  specs como a prévia as vê (variáveis do laboratório vazias e ausentes) e exige que nenhuma rebente ao carregar.
*/
const VARIAVEIS_DO_LAB = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "LAB_DB_URL",
  "INTEGRACOES_SIMULADAS",
];

function listar(vazias: boolean) {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const v of VARIAVEIS_DO_LAB) {
    if (vazias) env[v] = "";
    else delete env[v];
  }
  return spawnSync(process.execPath, ["node_modules/@playwright/test/cli.js", "test", "--list", "--project=chromium"], {
    env,
    encoding: "utf8",
    timeout: 120_000,
    maxBuffer: 64 * 1024 * 1024,
  });
}

const specs = readdirSync("tests/e2e/specs").filter((f) => f.endsWith(".spec.ts")).length;

for (const vazias of [true, false]) {
  test(`E1343: todas as specs carregam com as variáveis do laboratório ${vazias ? "vazias (como na prévia)" : "ausentes"}`, () => {
    const r = listar(vazias);
    const saida = `${r.stdout}\n${r.stderr}`;
    const erros = saida.split("\n").filter((l) => /^\s*(\w*Error|Error):/.test(l));
    assert.deepEqual(erros, [], `nenhuma spec rebenta ao carregar:\n${saida.slice(0, 4000)}`);
    assert.equal(r.status, 0, `a listagem termina bem:\n${saida.slice(-2000)}`);
    const total = saida.match(/Total: (\d+) tests? in (\d+) files?/);
    assert.ok(total, "a listagem traz o total");
    assert.ok(Number(total[2]) >= specs, `todas as ${specs} specs entram na lista (vieram ${total[2]})`);
  });
}
