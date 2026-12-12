import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { provarA0390, falhasDa0390 } from "../fixtures/prova-0390";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T2403 — 0390 (ORDEM-2403, adendo; classe B: os valores fixam-se na aceitação). A 0390, o aplicar e o rollback de
  produção, TAL COMO ESTÃO, corridos num banco descartável com os privilégios por omissão do Supabase
  (tests/e2e/fixtures/prova-0390.ts): a tabela fechada (o service_role só lê e insere), a cópia que não muda, as recusas,
  a cascata com a candidatura, reaplicar e o rollback. Laboratório; não é prova ao vivo no site.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const ler = (f: string) => readFileSync(f, "utf8");

test.describe("T2403 — 0390 executada: os valores do aceite", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });

  test("a 0390, o aplicar e o rollback corridos de verdade", async () => {
    const p = await provarA0390(
      DB,
      ler("supabase/migrations/0390_valores_do_aceite.sql"),
      ler("supabase/producao/aplicar-0390.sql"),
      ler("supabase/producao/rollback/0390_rollback.sql"),
    );
    expect(falhasDa0390(p), "nenhum caso da 0390 falha").toEqual([]);
  });
});
