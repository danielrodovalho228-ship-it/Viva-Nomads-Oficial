import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { provarA0384 } from "../fixtures/prova-0384";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1840 — 0384 @E1316 (ORDEM-DUET-1828, decisão 1: o alerta de busca salva cortado pelo interruptor fica separado). A
  0384, o aplicar e o rollback de produção, TAL COMO ESTÃO, corridos num banco descartável (tests/e2e/fixtures/prova-0384.ts):
  a coluna cortado_em nasce vazia nas linhas de antes; o corte grava-a; reaplicar sem efeito; o aplicar regista-se uma
  vez com o nome certo; o rollback tira a coluna e o registo sem apagar linha nenhuma. Laboratório; não é prova ao vivo.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const MIGRACAO = readFileSync("supabase/migrations/0384_alerta_busca_cortado_e1316.sql", "utf8");
const APLICAR = readFileSync("supabase/producao/aplicar-0384.sql", "utf8");
const ROLLBACK = readFileSync("supabase/producao/rollback/0384_rollback.sql", "utf8");

test.describe("T1840 — 0384 executada: o alerta de busca cortado pelo interruptor @E1316", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });

  test("a 0384, o aplicar e o rollback corridos de verdade", async () => {
    const p = await provarA0384(DB, MIGRACAO, APLICAR, ROLLBACK);
    expect.soft(p.erroMigracao, "a 0384 aplica-se sem erro").toBeNull();
    expect.soft(p.colunaNula, "cortado_em aceita vazio").toBe(true);
    expect.soft(p.linhasAntigasSemCorte, "as linhas de antes ficam sem corte (nada se reescreve)").toBe(2);
    expect.soft(p.corte, "o corte grava cortado_em").toBeNull();
    expect.soft(p.reaplicar, "reaplicar a 0384 sem efeito").toBeNull();
    expect.soft(p.aplicar.erro1, "o aplicar corre").toBeNull();
    expect.soft(p.aplicar.erro2, "o aplicar corre de novo").toBeNull();
    expect.soft(p.aplicar.registos, "regista-se uma vez").toBe(1);
    expect.soft(p.aplicar.nome).toBe("0384_alerta_busca_cortado_e1316");
    expect.soft(p.rollback.erro, "o rollback corre").toBeNull();
    expect.soft(p.rollback.registo, "o rollback tira o registo").toBe(0);
    expect.soft(p.rollback.coluna, "o rollback tira a coluna").toBe(0);
    expect.soft(p.rollback.linhas, "nenhuma linha se apaga").toBe(2);
  });
});
