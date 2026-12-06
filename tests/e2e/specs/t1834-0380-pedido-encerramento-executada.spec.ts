import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { conferir, provarA0380 } from "../fixtures/prova-0380";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1834 — 0380 @E1260 (ORDENS-DUET 1639 e 1641, D1–D5; regra da casa: a trava que afirma comportamento é EXECUTADA num
  banco descartável). A própria 0380, o aplicar e o rollback de produção, TAL COMO ESTÃO, corridos num banco descartável
  (a fixture tests/e2e/fixtures/prova-0380.ts): a conclusão do pedido numa transação só (encerra e conclui, ou fica sem
  efeito), o gatilho que fecha o pedido aberto quando o contrato sai de ativo por outro caminho, o índice de um aberto, o
  arquivamento aos 90 dias, as permissões, reaplicar, o registo e o rollback. Laboratório; não é prova ao vivo no site.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const MIGRACAO = readFileSync("supabase/migrations/0380_pedido_encerramento_e1260.sql", "utf8");
const APLICAR = readFileSync("supabase/producao/aplicar-0380.sql", "utf8");
const ROLLBACK = readFileSync("supabase/producao/rollback/0380_rollback.sql", "utf8");
test.describe("T1834 — 0380 executada: o pedido de encerramento acaba sempre num estado @E1260", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });

  test("a 0380, o aplicar e o rollback corridos de verdade", async () => {
    const p = await provarA0380(DB, MIGRACAO, APLICAR, ROLLBACK);
    for (const [nome, ok] of conferir(p)) expect.soft(ok, `${nome}\n${JSON.stringify(p, null, 1).slice(0, 4000)}`).toBe(true);
  });
});
