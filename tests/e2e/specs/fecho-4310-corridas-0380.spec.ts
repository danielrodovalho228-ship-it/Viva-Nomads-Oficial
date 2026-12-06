import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { conferirCorridas, provarCorridasDa0380 } from "../fixtures/fecho-4310-corrida";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  Fecho da Pista 3 sobre o PR 4310 (E1260): as corridas da encerrar_contrato (0380) em duas sessões reais, num banco
  descartável — K1 a dupla conclusão do mesmo pedido; K2 a ordem dos bloqueios contra o outro caminho (sem deadlock).
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const MIGRACAO = readFileSync("supabase/migrations/0380_pedido_encerramento_e1260.sql", "utf8");

test.describe("fecho 4310 — as corridas da 0380 @E1260", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });
  test("duas sessões: a dupla conclusão e a ordem dos bloqueios", async () => {
    const p = await provarCorridasDa0380(DB, MIGRACAO);
    for (const [nome, ok] of conferirCorridas(p)) expect.soft(ok, `${nome}\n${JSON.stringify(p)}`).toBe(true);
  });
});
