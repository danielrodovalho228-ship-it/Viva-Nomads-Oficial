/**
 * E1387 F2 — os erros das funções da base (`vg:<codigo>`, e o que falta no detalhe) viram o corpo do contrato
 * f2-servidor.2 (§2). Qualquer outro erro é `indisponivel`, sem texto da base na resposta. Puro.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { CODIGOS } from "./contrato-f2.ts";
import { codigoDaBase, corpoDeErro } from "./erros.ts";

test("vg:<codigo> da base vira o código do contrato", () => {
  for (const c of Object.keys(CODIGOS)) {
    assert.deepEqual(codigoDaBase({ message: `vg:${c}`, details: "" }), c === "incompleta" ? { codigo: c, faltam: [] } : { codigo: c });
  }
});

test("incompleta leva o que falta, lido do detalhe", () => {
  const faltam = [{ tipo: "vaga", comodoId: "fachada", vaga: "Fachada inteira" }, { tipo: "marca", comodoId: "cozinha", itemId: "pia" }];
  assert.deepEqual(codigoDaBase({ message: "vg:incompleta", details: JSON.stringify(faltam) }), { codigo: "incompleta", faltam });
  assert.deepEqual(codigoDaBase({ message: "vg:incompleta", details: "{torto" }), { codigo: "incompleta", faltam: [] });
});

test("qualquer outro erro é indisponivel", () => {
  assert.deepEqual(codigoDaBase(null), { codigo: "indisponivel" });
  assert.deepEqual(codigoDaBase({ message: "permission denied for table x" }), { codigo: "indisponivel" });
  assert.deepEqual(codigoDaBase({ message: "vg:inventado" }), { codigo: "indisponivel" });
  assert.deepEqual(codigoDaBase({ message: "xvg:nao_encontrada" }), { codigo: "indisponivel" });
});

test("o corpo do erro: texto da tela, código e, só em incompleta, faltam", () => {
  assert.deepEqual(corpoDeErro("nao_encontrada"), { error: CODIGOS.nao_encontrada.texto, codigo: "nao_encontrada" });
  assert.deepEqual(corpoDeErro("incompleta", [{ tipo: "conferencia", itemId: "pia" }]), {
    error: CODIGOS.incompleta.texto, codigo: "incompleta", faltam: [{ tipo: "conferencia", itemId: "pia" }],
  });
  assert.equal("faltam" in corpoDeErro("pedido_invalido", [{ tipo: "conferencia", itemId: "pia" }]), false);
  for (const c of Object.keys(CODIGOS) as (keyof typeof CODIGOS)[]) assert.doesNotMatch(JSON.stringify(corpoDeErro(c)), /https?:|token=/);
});
