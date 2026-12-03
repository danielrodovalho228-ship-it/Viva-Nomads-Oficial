import { test, expect } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { conferir, provarA0382 } from "../fixtures/prova-0382";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1836 — 0382 @E1289 (ESPEC-E1289-v4, secção 8, acréscimo T; ORDEM-DUET-1674; regra da casa: a trava que afirma
  comportamento é EXECUTADA num banco descartável). A 0377, a 0380, a 0381 e depois a própria 0382, o aplicar e o
  rollback de produção, TAL COMO ESTÃO, corridos num banco descartável (a fixture tests/e2e/fixtures/prova-0382.ts): a
  tabela única de casos (a mesma do gémeo JS), uma escrita só que não se repete, a taxa paga nunca tocada (também em
  corrida com o webhook, em duas sessões), o evento no contrato, as permissões, os dois caminhos (equipe e rotina),
  reaplicar, o registo e o rollback. Laboratório; não é prova ao vivo.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const ler = (f: string) => (existsSync(f) ? readFileSync(f, "utf8") : `select 1/0 -- falta ${f}`);
const ANTES = {
  m0377: ler("supabase/migrations/0377_contrato_morto_e1283.sql"),
  m0380: ler("supabase/migrations/0380_pedido_encerramento_e1260.sql"),
  m0381: ler("supabase/migrations/0381_cancelar_pela_equipe_e1289.sql"),
};
const MIGRACAO = ler("supabase/migrations/0382_cancelar_taxa_de_cancelado_e1289.sql");
const APLICAR = ler("supabase/producao/aplicar-0382.sql");
const ROLLBACK = ler("supabase/producao/rollback/0382_rollback.sql");

test.describe("T1836 — 0382 executada: a taxa do contrato cancelado sem as duas assinaturas cancela-se, a paga nunca é tocada @E1289", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 180_000 });

  test("a 0382, o aplicar e o rollback corridos de verdade", async () => {
    const p = await provarA0382(DB, ANTES, MIGRACAO, APLICAR, ROLLBACK);
    for (const [nome, ok] of conferir(p)) expect.soft(ok, `${nome}\n${JSON.stringify(p, null, 1).slice(0, 6000)}`).toBe(true);
  });
});
