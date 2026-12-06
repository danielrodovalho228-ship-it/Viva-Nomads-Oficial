import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { provarA0378, type ProvaDa0378 } from "../fixtures/prova-0378";
import { NO_LABORATORIO } from "../fixtures/laboratorio";
import { guardContactInfo } from "../../../src/lib/messages/contact-guard";

/*
  T1831 — 0378 @E1283 (lotes 58 e 62; ORDEM-DUET 1581: a paridade tela × banco do E1277). A 0378, o aplicar e o rollback
  de produção corridos num banco descartável sobre a mask_contact da 0287 (tests/e2e/fixtures/prova-0378.ts). Prova nos
  dois sentidos, contra a guarda do servidor (guardContactInfo, a que a tela usa): o número de documento inteiro na tela
  E no banco; os telefones disfarçados mascarados nos dois. Fora do número de documento, a saída da máscara é a mesma de
  antes. Laboratório; não é prova ao vivo no site.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const M0287 = readFileSync("supabase/migrations/0287_mensagens_protecoes_leitura.sql", "utf8");
const MIGRACAO = readFileSync("supabase/migrations/0378_mascara_chat_documento_e1283.sql", "utf8");
const APLICAR = readFileSync("supabase/producao/aplicar-0378.sql", "utf8");
const ROLLBACK = readFileSync("supabase/producao/rollback/0378_rollback.sql", "utf8");

const INTEIROS = ["Peço a anulação do recibo REC-2026-000123.", "REC-2026-000123", "CAU-2026-004512 e DEV-2026-000007"];
const MASCARADOS = ["REC-11987654321", "REC-1134-567890", "REC-2026-11987654321", "REC-2026-0001234", "XREC-2026-000123", "ORC-2026-000123"];
const IGUAIS = ["(11) 98765-4321", "me liga 11987654321", "ana@x.com", "veja www.exemplo.com", "@meuperfil", "https://vivanomads.com.br/x", "Ótima estadia"];
const MISTO = "Recibo REC-2026-000123; o meu número é 11987654321";
const DIGITOS = /\d{4}-\d{6}/;

test.describe("T1831 — 0378 executada: a máscara do chat respeita o número de documento, como a tela @E1283", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });

  test("a 0378, o aplicar e o rollback corridos de verdade; a paridade com a guarda do servidor", async () => {
    const p: ProvaDa0378 = await provarA0378(DB, M0287, MIGRACAO, APLICAR, ROLLBACK, [...INTEIROS, ...MASCARADOS, ...IGUAIS, MISTO]);
    expect.soft(p.erroMigracao, "a 0378 aplica-se sem erro").toBeNull();
    for (const t of INTEIROS) {
      expect.soft(p.depois[t], `${t}: inteiro no banco`).toBe(t);
      expect.soft(guardContactInfo(t).text, `${t}: inteiro na tela`).toBe(t);
    }
    for (const t of MASCARADOS) {
      expect.soft(p.depois[t], `${t}: mascarado no banco`).toContain("🔒");
      expect.soft(guardContactInfo(t).masked, `${t}: mascarado na tela`).toBe(true);
    }
    for (const t of IGUAIS) expect.soft(p.depois[t], `${t}: a mesma saída de antes`).toBe(p.antes[t]);
    expect.soft(p.depois[MISTO], "o recibo inteiro e o telefone mascarado, no banco").toMatch(/REC-2026-000123[\s\S]*🔒/);
    expect.soft(p.depois[MISTO]).not.toContain("11987654321");
    expect.soft(guardContactInfo(MISTO).text).toMatch(/REC-2026-000123/);
    expect.soft(p.antes["REC-2026-000123"], "antes da 0378, o banco mascarava o recibo").not.toMatch(DIGITOS);
    expect.soft(p.reaplicar, "reaplicada, sem erro").toBeNull();
    expect.soft({ ...p.aplicar, depois: undefined }).toEqual({ erro1: null, erro2: null, registos: 1, nome: "0378_mascara_chat_documento_e1283", depois: undefined });
    expect.soft(p.aplicar.depois, "o aplicar dá a mesma máscara que a migração").toEqual(p.depois);
    expect.soft(p.rollback.erro).toBeNull();
    expect.soft(p.rollback.registo, "sai o registo").toBe(0);
    expect.soft(p.rollback.saida, "o rollback repõe a máscara da 0287").toEqual(p.antes);
  });
});
