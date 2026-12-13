/*
  Decisão do Gerente (13/12, sobre o #4685): o limite das respostas rápidas é o do mockup aprovado, 25. Vale no código
  (a regra e a tela) e no banco (o gatilho da 0230, refeito na 0420), e o aplicar da produção é a cópia da migração.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LIMITE_RESPOSTAS, MSG_LIMITE_RESPOSTAS, validarResposta } from "./regras.ts";
import { CTX_RESPOSTAS } from "../ferramentas/respostas-tela.ts";

const ler = (p: string) => readFileSync(p, "utf8");

test("L1 o código: 25, a 25.ª salva entra e a 26.ª não", () => {
  assert.equal(LIMITE_RESPOSTAS, 25);
  assert.equal(validarResposta({ titulo: "A", texto: "B" }, 24).ok, true);
  assert.deepEqual(validarResposta({ titulo: "A", texto: "B" }, 25), { ok: false, erro: MSG_LIMITE_RESPOSTAS });
  assert.equal(MSG_LIMITE_RESPOSTAS, "Você já tem 25 respostas salvas. Apague uma para salvar outra.");
  assert.match(CTX_RESPOSTAS, /^Até 25 respostas salvas/);
});

test("L2 o banco: o gatilho refeito conta até 25, na migração e no aplicar, que se regista", () => {
  for (const p of ["supabase/migrations/0420_respostas_rapidas_25.sql", "supabase/producao/aplicar-0420.sql"]) {
    const s = ler(p).split("\n").filter((l) => !l.startsWith("--")).join("\n"); // o código, sem o cabeçalho (o "-- remove:" cita o 20)
    assert.match(s, /where owner_id = new\.owner_id\) >= 25 then/, p);
    assert.match(s, /raise exception 'limite de 25 respostas rápidas' using errcode = 'P0001';/, p);
    assert.doesNotMatch(s, />= 20 then/, p);
  }
  const a = ler("supabase/producao/aplicar-0420.sql");
  assert.match(a, /^begin;$/m);
  assert.match(a, /^commit;$/m);
  assert.match(a, /'0420_respostas_rapidas_25'/);
  assert.match(ler("supabase/producao/rollback/0420_rollback.sql"), />= 20 then/);
});
