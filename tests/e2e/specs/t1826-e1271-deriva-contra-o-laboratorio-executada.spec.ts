import { test, expect } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1826 — E1271 PR 1, o caso A5 EXECUTADO: a guarda de deriva diária, corrida contra o banco do laboratório (o Supabase
  local, com TODAS as migrações do repositório e o alinhamento com produção), dá verde — o mesmo código que, de dia, corre
  contra o banco de testes. Se a leitura do catálogo (prosrc, gatilhos, políticas) e a do repositório não baterem, é aqui
  que se vê, antes de a guarda diária ficar vermelha por um falso alarme. Corre a CLI (node scripts/teste/deriva.mjs), a
  mesma linha do workflow diário: o Playwright carrega os specs como CommonJS e não importa o .mjs. Laboratório.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

test.describe("T1826 — a guarda de deriva contra o laboratório @E1271", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 180_000 });

  test("A5: o banco do laboratório é igual ao repositório (registo, funções, gatilhos, políticas)", async () => {
    const r = spawnSync(process.execPath, ["scripts/teste/deriva.mjs"], { env: { ...process.env, TESTE_SUPABASE_DB_URL: DB }, encoding: "utf8" });
    console.log("[t1826]", JSON.stringify({ status: r.status, saida: r.stdout.trim(), diferencas: r.stderr.trim().split("\n").slice(0, 40) }));
    expect(r.stderr.trim()).toBe("");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("o banco de testes é igual ao repositório");
  });
});
