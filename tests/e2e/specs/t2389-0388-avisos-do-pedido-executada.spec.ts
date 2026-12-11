import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { provarA0388, falhasDa0388 } from "../fixtures/prova-0388";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T2389 — 0388 @E1415 (ORDEM-DUET-2370, 2374, 2376; ordem formal 2378; regra da casa: a trava que afirma comportamento é
  EXECUTADA num banco descartável). A própria 0388, o aplicar e o rollback de produção, TAL COMO ESTÃO, corridos num
  banco descartável (tests/e2e/fixtures/prova-0388.ts): um caso por condição da tabela da decisão — cidade, período pela
  ocupação única (E1298), orçamento a 100% pelo total do cartão (105% é 'quase'), opcional preenchido, publicado,
  contas apagadas, teste/real — e as tabelas que correm dos dois lados (total do cartão, duração e ocupação: banco =
  site). As travas do site: src/lib/pedidos/e1415-aviso-pedido.test.ts e src/lib/data/e1415-aviso-pedido-servidor.test.ts.
  Laboratório; não é prova ao vivo no site.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const MIGRACAO = readFileSync("supabase/migrations/0388_avisos_do_pedido_e1415.sql", "utf8");
const APLICAR = readFileSync("supabase/producao/aplicar-0388.sql", "utf8");
const ROLLBACK = readFileSync("supabase/producao/rollback/0388_rollback.sql", "utf8");

test.describe("T2389 — 0388 executada: o modelo de avisos do pedido de moradia @E1415", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });

  test("a 0388, o aplicar e o rollback corridos de verdade", async () => {
    const p = await provarA0388(DB, MIGRACAO, APLICAR, ROLLBACK);
    expect(falhasDa0388(p), "nenhuma condição da tabela falha").toEqual([]);
  });
});
