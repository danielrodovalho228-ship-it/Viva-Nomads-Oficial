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
    console.log("[t1826]", JSON.stringify({ status: r.status, saida: r.stdout.trim(), diferencas: r.stderr.trim().split("\n") }));
    expect(r.stderr.trim()).toBe("");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("o banco de testes é igual ao repositório");
  });

  // ORDEM-DUET 1515, A4-m1: o caminho vermelho da CLI. Um banco descartável, só com o registo das migrações (vazio): a
  // deriva tem de sair com 1 e nomear as diferenças. Sem isto, uma CLI que sai sempre com 0 passaria na guarda diária.
  test("A4: um banco que não é o repositório (só o registo, vazio) — a CLI sai com 1 e nomeia as diferenças", async () => {
    const nome = `deriva_vazia_${process.pid}`;
    const url = new URL(DB);
    const outra = new URL(DB);
    outra.pathname = `/${nome}`;
    const sql = (alvo: string, comando: string) =>
      spawnSync(process.execPath, ["--input-type=module", "-e", `import postgres from "postgres"; const s = postgres(process.argv[1], { max: 1, onnotice: () => {} }); try { await s.unsafe(process.argv[2]); } finally { await s.end(); }`, alvo, comando], { encoding: "utf8" });
    sql(url.toString(), `drop database if exists ${nome}`);
    const criar = sql(url.toString(), `create database ${nome}`);
    expect(criar.status, criar.stderr).toBe(0);
    try {
      const registo = sql(outra.toString(), "create schema supabase_migrations; create table supabase_migrations.schema_migrations (version text primary key, statements text[], name text)");
      expect(registo.status, registo.stderr).toBe(0);
      const r = spawnSync(process.execPath, ["scripts/teste/deriva.mjs"], { env: { ...process.env, TESTE_SUPABASE_DB_URL: outra.toString() }, encoding: "utf8" });
      console.log("[t1826 A4]", JSON.stringify({ status: r.status, linhas: r.stderr.trim().split("\n").length, primeiras: r.stderr.trim().split("\n").slice(0, 3) }));
      expect(r.status).toBe(1);
      expect(r.stdout).not.toContain("é igual ao repositório");
      expect(r.stderr).toContain("registo: falta a migração 0076_");
      expect(r.stderr).toContain("função: falta a função public.contem_documento(text)");
    } finally {
      sql(url.toString(), `drop database if exists ${nome}`);
    }
  });
});
