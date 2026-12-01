import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { provarA0379, type ProvaDa0379 } from "../fixtures/prova-0379";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1832 — E1284: o pagamento só depois das duas assinaturas (ORDENS-DUET 1604 e 1605; regra da casa: a trava que afirma
  comportamento é EXECUTADA num banco descartável). A própria 0379, o aplicar e o rollback de produção, TAL COMO ESTÃO,
  corridos num banco descartável (tests/e2e/fixtures/prova-0379.ts) sobre a política de inserção do dono na forma da
  0367. Laboratório; não é prova ao vivo no site.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const MIGRACAO = readFileSync("supabase/migrations/0379_pagamento_so_assinado_e1284.sql", "utf8");
const APLICAR = readFileSync("supabase/producao/aplicar-0379.sql", "utf8");
const ROLLBACK = readFileSync("supabase/producao/rollback/0379_rollback.sql", "utf8");
const RLS = /row-level security/;

test.describe("T1832 — E1284: a 0379 executada (pagamento só com as duas assinaturas) @E1284", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });

  test("a 0379, o aplicar e o rollback corridos de verdade", async () => {
    const p: ProvaDa0379 = await provarA0379(DB, MIGRACAO, APLICAR, ROLLBACK);
    expect.soft(p.antes.semAssinaturas, "antes da 0379, o dono registava sem assinaturas (o buraco)").toBeNull();
    expect.soft(p.migracao.erro, "a 0379 aplica-se sem erro").toBeNull();
    expect.soft(p.migracao.reaplicar, "reaplicada, sem erro").toBeNull();
    expect.soft(p.depois.nenhuma ?? "", "sem nenhuma assinatura: recusado pela política").toMatch(RLS);
    expect.soft(p.depois.so_dono ?? "", "só a do dono: recusado").toMatch(RLS);
    expect.soft(p.depois.so_morador ?? "", "só a do morador: recusado").toMatch(RLS);
    expect.soft(p.depois.as_duas, "com as duas: entra").toBeNull();
    expect.soft(p.depois.caucaoAsDuas, "a caução com as duas: entra").toBeNull();
    expect.soft(p.depois.outroDonoAsDuas ?? "", "o contrato de outro dono, mesmo assinado: recusado").toMatch(RLS);
    expect.soft(p.depois.serviceRoleSemAssinaturas, "o service_role não passa pela política (leitura aprovada)").toBeNull();
    expect.soft(p.aplicar.erro1, "o aplicar de produção aplica").toBeNull();
    expect.soft(p.aplicar.erro2, "e reaplica sem erro").toBeNull();
    expect.soft(p.aplicar.registos, "regista-se uma só vez").toBe(1);
    expect.soft(p.aplicar.nome).toBe("0379_pagamento_so_assinado_e1284");
    expect.soft(p.aplicar.depoisNenhuma ?? "", "depois do aplicar: sem assinaturas, recusado").toMatch(RLS);
    expect.soft(p.aplicar.depoisSoDono ?? "", "depois do aplicar: só a do dono, recusado").toMatch(RLS);
    expect.soft(p.aplicar.depoisSoMorador ?? "", "depois do aplicar: só a do morador, recusado").toMatch(RLS);
    expect.soft(p.aplicar.depoisAsDuas, "depois do aplicar: com as duas, entra").toBeNull();
    expect.soft(p.rollback.erro, "o rollback corre sem erro").toBeNull();
    expect.soft(p.rollback.politicaIgualA0367, "o rollback repõe a política da 0367, texto a texto").toBe(true);
    expect.soft(p.rollback.semAssinaturas, "depois do rollback, o dono volta a registar sem assinaturas").toBeNull();
    expect.soft(p.rollback.registo, "o registo da 0379 sai").toBe(0);
  });
});
