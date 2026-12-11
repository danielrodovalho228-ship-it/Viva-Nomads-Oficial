import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { provarA0389, falhasDa0389 } from "../fixtures/prova-0389";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T2392 — 0389 @E1419 (ORDEM-DUET-2386; regra da casa: a trava que afirma comportamento é EXECUTADA num banco
  descartável). A própria 0389, o aplicar e o rollback de produção, TAL COMO ESTÃO, sobre a pendencias_para_apagar_conta
  da 0385 tirada do ficheiro (tests/e2e/fixtures/prova-0389.ts): a jornada do Z-058 (negativa A e positiva), a
  negativa B, o último evento seja ele qual for, repetir sem efeito, as recusas, a falha que não derruba a escrita, o
  reaplicar e o rollback. Laboratório; não é prova ao vivo no site.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const ler = (f: string) => readFileSync(f, "utf8");

test.describe("T2392 — 0389 executada: o fecho do contrato @E1419", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });

  test("a 0389, o aplicar e o rollback corridos de verdade", async () => {
    const p = await provarA0389(
      DB,
      ler("supabase/migrations/0385_apagar_conta_e1349.sql"),
      ler("supabase/migrations/0389_fecho_do_contrato_e1419.sql"),
      ler("supabase/producao/aplicar-0389.sql"),
      ler("supabase/producao/rollback/0389_rollback.sql"),
    );
    expect(falhasDa0389(p), "nenhum caso do fecho falha").toEqual([]);
  });
});
