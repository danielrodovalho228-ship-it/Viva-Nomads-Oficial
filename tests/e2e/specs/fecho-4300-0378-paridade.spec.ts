import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { provarA0378 } from "../fixtures/prova-0378";
import { NO_LABORATORIO } from "../fixtures/laboratorio";
import { guardContactInfo } from "../../../src/lib/messages/contact-guard";

/*
  Fecho da Pista 3 (mordida do PR 4300, E1283, cabeça f85a9d0a2) — a paridade tela × banco da 0378, numa mensagem com
  MAIS de um número. A 0378 guardava o número de documento com replace(), que troca TODAS as ocorrências do texto — também
  dentro de outro número maior: com um recibo verdadeiro na mesma mensagem, um telefone disfarçado ao lado
  (CAU-2026-0045121234, a cauda de 10 dígitos) ficava INTEIRO no banco, enquanto a tela (guardContactInfo) o mascara.
  Executado no banco descartável da prova 0378, contra a guarda do servidor: a saída é a mesma nos dois lados (o marcador
  de máscara normalizado), caso a caso.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const ler = (f: string) => readFileSync(f, "utf8");
const CASOS = [
  "REC-2026-000123 e XREC-2026-000123",
  "REC-2026-000123 e REC-2026-0001234567",
  "CAU-2026-004512 e CAU-2026-0045121234",
  "REC-2026-000123 REC-2026-11987654321",
  "REC-2026-000123", "XREC-2026-000123", "REC-2026-0001234567", "rec-2026-000123", "REC-2026-12345", "REC-2026-1234567",
  "DOS-2026-000001", "ORC-2026-000123", "REC-1999-000123", "REC-2026-000123a", "REC-2026-000123-4567",
];
const so = (s: string) => s.replace(/🔒 \[(contato|link) protegido\]|\[(contato|link|documento) protegido\]/g, "§");

test.describe("Fecho 4300 — a 0378 e a tela concordam também com mais de um número na mensagem @E1283", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });

  test("a máscara do banco e a guarda da tela dão a mesma saída, caso a caso", async () => {
    const p = await provarA0378(
      DB,
      ler("supabase/migrations/0287_mensagens_protecoes_leitura.sql"),
      ler("supabase/migrations/0378_mascara_chat_documento_e1283.sql"),
      ler("supabase/producao/aplicar-0378.sql"),
      ler("supabase/producao/rollback/0378_rollback.sql"),
      CASOS,
    );
    expect(p.erroMigracao).toBeNull();
    for (const t of CASOS) {
      expect.soft(so(p.depois[t]), `${t}: banco = tela`).toBe(so(guardContactInfo(t).text));
      expect.soft(so(p.aplicar.depois[t]), `${t}: aplicar = tela`).toBe(so(guardContactInfo(t).text));
    }
    expect.soft(p.depois["CAU-2026-004512 e CAU-2026-0045121234"]).not.toContain("0045121234");
  });
});
