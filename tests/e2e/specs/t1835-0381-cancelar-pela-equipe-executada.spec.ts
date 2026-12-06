import { test, expect } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { conferir, provarA0381 } from "../fixtures/prova-0381";
import { conferir as conferirA0380, provarA0380 } from "../fixtures/prova-0380";
import { conferirCorridas, provarCorridasDa0380 } from "../fixtures/fecho-4310-corrida";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1835 — 0381 @E1289 (ESPEC-E1289-v3; regra da casa: a trava que afirma comportamento é EXECUTADA num banco
  descartável). A 0380 e depois a própria 0381, o aplicar e o rollback de produção, TAL COMO ESTÃO, corridos num banco
  descartável (a fixture tests/e2e/fixtures/prova-0381.ts): a tabela única de casos X2 (a mesma dos gémeos JS), o evento
  com o autor e o motivo, a regra da 0176 (X1: o cancelado solta o imóvel), as permissões, as corridas em duas sessões
  (P7a cancelar × assinar; P7b o K2 do cancelamento), reaplicar, o registo e o rollback. Laboratório; não é prova ao vivo.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const ler = (f: string) => (existsSync(f) ? readFileSync(f, "utf8") : `select 1/0 -- falta ${f}`);
const M0380 = ler("supabase/migrations/0380_pedido_encerramento_e1260.sql");
const MIGRACAO = ler("supabase/migrations/0381_cancelar_pela_equipe_e1289.sql");
const APLICAR = ler("supabase/producao/aplicar-0381.sql");
const ROLLBACK = ler("supabase/producao/rollback/0381_rollback.sql");
const APLICAR_0380 = ler("supabase/producao/aplicar-0380.sql");
const ROLLBACK_0380 = ler("supabase/producao/rollback/0380_rollback.sql");

test.describe("T1835 — 0381 executada: o contrato não assinado é cancelado pela equipe, nunca encerrado @E1289", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 180_000 });

  test("a 0381, o aplicar e o rollback corridos de verdade", async () => {
    const p = await provarA0381(DB, M0380, MIGRACAO, APLICAR, ROLLBACK);
    for (const [nome, ok] of conferir(p)) expect.soft(ok, `${nome}\n${JSON.stringify(p, null, 1).slice(0, 6000)}`).toBe(true);
  });

  // P10 (reforço 1 da Pista 3): a 0381 re-prova a 0380 — a t1834 inteira e as corridas K1/K2 do fecho do 4310, com a
  // 0381 aplicada logo a seguir à 0380 (as massas dessas provas nascem com as duas assinaturas).
  test("P10 — a t1834 inteira corre outra vez sobre a 0381", async () => {
    const p = await provarA0380(DB, M0380, APLICAR_0380, ROLLBACK_0380, MIGRACAO);
    for (const [nome, ok] of conferirA0380(p)) expect.soft(ok, `${nome}\n${JSON.stringify(p, null, 1).slice(0, 4000)}`).toBe(true);
  });

  test("P10 — as corridas K1 e K2 do fecho do 4310 correm outra vez sobre a 0381", async () => {
    const p = await provarCorridasDa0380(DB, M0380, MIGRACAO);
    for (const [nome, ok] of conferirCorridas(p)) expect.soft(ok, `${nome}\n${JSON.stringify(p)}`).toBe(true);
  });
});
