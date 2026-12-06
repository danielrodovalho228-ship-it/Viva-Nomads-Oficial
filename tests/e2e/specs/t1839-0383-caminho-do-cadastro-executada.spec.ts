import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { LINHAS_0383, provarA0383 } from "../fixtures/prova-0383";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1839 — 0383 @E1308 (ORDEM-DUET-1762, dúvida 4: o concluir_cadastro com o caminho anotado, código ou Google). A 0383,
  o aplicar e o rollback de produção, TAL COMO ESTÃO, corridos num banco descartável (tests/e2e/fixtures/prova-0383.ts):
  a coluna aceita só os caminhos da lista e só no concluir_cadastro; as linhas de antes ficam; reaplicar sem efeito; o
  aplicar regista-se uma vez com o nome certo; o rollback tira a coluna e o registo sem apagar linha nenhuma.
  Laboratório; não é prova ao vivo no site.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const MIGRACAO = readFileSync("supabase/migrations/0383_eventos_caminho_e1308.sql", "utf8");
const APLICAR = readFileSync("supabase/producao/aplicar-0383.sql", "utf8");
const ROLLBACK = readFileSync("supabase/producao/rollback/0383_rollback.sql", "utf8");

test.describe("T1839 — 0383 executada: o caminho do cadastro concluído @E1308", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });

  test("a 0383, o aplicar e o rollback corridos de verdade", async () => {
    const p = await provarA0383(DB, MIGRACAO, APLICAR, ROLLBACK);
    expect.soft(p.erroMigracao, "a 0383 aplica-se sem erro").toBeNull();
    for (const { nome, aceita } of LINHAS_0383) expect.soft(p.linhas[nome], nome).toBe(aceita);
    expect.soft(p.reaplicar, "reaplicar a 0383 sem efeito").toBeNull();
    expect.soft(p.aplicar.erro1, "o aplicar corre").toBeNull();
    expect.soft(p.aplicar.erro2, "o aplicar corre de novo").toBeNull();
    expect.soft(p.aplicar.registos, "regista-se uma vez").toBe(1);
    expect.soft(p.aplicar.nome).toBe("0383_eventos_caminho_e1308");
    expect.soft(p.rollback.erro, "o rollback corre").toBeNull();
    expect.soft(p.rollback.registo, "o rollback tira o registo").toBe(0);
    expect.soft(p.rollback.coluna, "o rollback tira a coluna").toBe(0);
    expect.soft(p.rollback.linhasAntigas, "nenhuma linha se apaga").toBe(2 + LINHAS_0383.filter((l) => l.aceita).length);
  });
});
