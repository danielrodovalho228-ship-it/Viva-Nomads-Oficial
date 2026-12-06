/*
  E1246 REABERTO (ORDEM-DUET 1471): a conta de QA nunca decide dinheiro na Central. Na repetição da perna 6b, a qa-muse-1
  (role admin, qa_admin, qa_leitor falso, is_teste) anulou o REC-2026-000009 num contrato de simulação: a regra antiga
  (observador-regras.ts, decidirObservador) só a recusava sobre dado REAL. A regra nova: qa_admin, qa_leitor, ou a conta
  que entrou pela porta de QA (qa_entradas) — recusa sempre, com a mensagem literal; a leitura não muda.
  Roda: node --test src/lib/qa/e1246-dinheiro-central.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";

const R = (await import("./observador-regras.ts")) as Record<string, unknown>;
const decidir = R.decidirQaNoDinheiro as (p: { qaAdmin: boolean; qaLeitor: boolean; entrouPelaPortaQa: boolean }) => string | null;

test("a mensagem literal da recusa (PROPOSTA DE TEXTO)", () => {
  assert.equal(R.MSG_QA_SEM_DINHEIRO, "Esta é uma conta de QA: ela não decide dinheiro na Central. A decisão fica para alguém da equipe.");
});

test("a regra: qualquer marca de QA recusa; sem nenhuma, segue", () => {
  assert.equal(typeof decidir, "function", "decidirQaNoDinheiro existe");
  const M = R.MSG_QA_SEM_DINHEIRO;
  assert.equal(decidir({ qaAdmin: true, qaLeitor: false, entrouPelaPortaQa: false }), M, "(a) a qa-muse-1 de produção");
  assert.equal(decidir({ qaAdmin: false, qaLeitor: true, entrouPelaPortaQa: false }), M, "(b) o leitor de QA");
  assert.equal(decidir({ qaAdmin: false, qaLeitor: false, entrouPelaPortaQa: true }), M, "(c) a conta que entrou pela porta de QA");
  assert.equal(decidir({ qaAdmin: true, qaLeitor: true, entrouPelaPortaQa: true }), M);
  assert.equal(decidir({ qaAdmin: false, qaLeitor: false, entrouPelaPortaQa: false }), null, "(d) a equipe");
});
