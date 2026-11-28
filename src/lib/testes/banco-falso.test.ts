/*
  ORDEM-DUET 1403 (o fecho da R19b nomeado pela Pista 3): o banco falso das travas é FIEL ao cliente real no maybeSingle —
  nenhuma linha dá null; uma dá a linha; MAIS de uma dá erro (PGRST116), como o supabase-js. Sem isto, uma leitura que
  perde um filtro (o tipo da conferência, por exemplo) passava nas travas a ler a primeira linha.
  Roda: node --test src/lib/testes/banco-falso.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarBanco } from "./banco-falso.ts";

test("maybeSingle: nenhuma linha → null sem erro; uma → a linha; mais de uma → erro PGRST116 e nenhum dado", async () => {
  const db = criarBanco({ conferencias: [{ id: "a", contrato_id: "c", tipo: "entrada" }, { id: "b", contrato_id: "c", tipo: "saida" }] });
  assert.deepEqual(await db.admin.from("conferencias").select("id").eq("contrato_id", "x").maybeSingle(), { data: null, error: null });
  assert.deepEqual(await db.admin.from("conferencias").select("id").eq("contrato_id", "c").eq("tipo", "entrada").maybeSingle(), { data: { id: "a" }, error: null });
  const r = await db.admin.from("conferencias").select("id").eq("contrato_id", "c").maybeSingle();
  assert.equal(r.data, null);
  assert.equal(r.error?.code, "PGRST116");
  assert.deepEqual(await db.admin.from("conferencias").select("id").eq("contrato_id", "c").limit(1).maybeSingle(), { data: { id: "a" }, error: null }, "com limit(1), uma linha");
});
