/*
  E1261 PR 4 — peça 1: a conta única do que é devido agora (PRONTIDAO-E1261-PR4-v4, 3.1; lote 36, 1; lote 37, dúvida 4). PURA.
  O devido agora é o valor fixado — o fim da disputa (acordo ou resultado); senão, a caução menos os descontos que contam (com
  a disputa aberta ou arquivada, isso é a parte indiscutível) — menos o já devolvido e confirmado. Nunca negativo. Quando dá
  zero, o motivo, nas três formas do coordenador (lote 37, dúvida 4), letra a letra.
  Roda: node --test src/lib/caucao/e1261-devido-agora.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";

const N = (await import("./devolucao-nos-itens.ts")) as unknown as Record<string, unknown>;
type R = { valor: number; motivo: "disputa" | "completo" | "zero" | null };
const devido = (p: { caucao: number; itens: { valor: number; status: string }[]; fim?: { saida: "acordo" | "vistoriador" | "juizado"; valor: number } | null; total?: number }) => {
  assert.equal(typeof N.devidoAgora, "function", "devidoAgora existe");
  return (N.devidoAgora as (p: unknown) => R)({ fim: null, total: 0, ...p });
};
const it = (valor: number, status: string) => ({ valor, status });

test("os três motivos do zero e a recusa, letra a letra (lote 37, dúvida 4)", () => {
  assert.deepEqual(N.MOTIVOS_DO_ZERO, {
    disputa: "o que já foi devolvido cobre a parte que ninguém discute, e o resto depende da disputa",
    completo: "a caução deste contrato já foi devolvida por inteiro",
    zero: "os descontos cobrem a caução inteira",
  });
  assert.equal((N.msgSemValorADevolver as (m: string) => string)("os descontos cobrem a caução inteira"), "Não há valor a devolver agora: os descontos cobrem a caução inteira.");
});

test("liberação integral (sem descontos, ou todos retirados): a caução, menos o já devolvido", () => {
  assert.deepEqual(devido({ caucao: 1000, itens: [] }), { valor: 1000, motivo: null });
  assert.deepEqual(devido({ caucao: 1000, itens: [it(300, "retirado")] }), { valor: 1000, motivo: null }, "o retirado não conta");
  assert.deepEqual(devido({ caucao: 1000, itens: [], total: 300 }), { valor: 700, motivo: null });
});

test("descontos valendo: a caução, menos os descontos que valem, menos o já devolvido", () => {
  assert.deepEqual(devido({ caucao: 1000, itens: [it(300, "aceito"), it(200, "proposto")] }), { valor: 500, motivo: null });
  assert.deepEqual(devido({ caucao: 1000, itens: [it(300, "aceito"), it(200, "aceito")], total: 450.5 }), { valor: 49.5, motivo: null }, "em centavos");
});

test("em disputa (aberta ou arquivada): a parte indiscutível, menos o já devolvido; coberta, o motivo da disputa", () => {
  const itens = [it(300, "contestado"), it(200, "aceito"), it(250, "retirado")];
  assert.deepEqual(devido({ caucao: 1000, itens }), { valor: 500, motivo: null }, "1000 − 300 − 200, sem o retirado");
  assert.deepEqual(devido({ caucao: 1000, itens, total: 200 }), { valor: 300, motivo: null });
  assert.deepEqual(devido({ caucao: 1000, itens, total: 500 }), { valor: 0, motivo: "disputa" });
  assert.deepEqual(devido({ caucao: 1000, itens, total: 700 }), { valor: 0, motivo: "disputa" }, "nunca negativo");
});

test("disputa encerrada (acordo ou resultado): o valor dele, menos o já devolvido; completo, o motivo do completo", () => {
  const itens = [it(300, "contestado"), it(200, "aceito")];
  assert.deepEqual(devido({ caucao: 1000, itens, fim: { saida: "acordo", valor: 900 }, total: 700 }), { valor: 200, motivo: null });
  assert.deepEqual(devido({ caucao: 1000, itens, fim: { saida: "juizado", valor: 700 }, total: 700 }), { valor: 0, motivo: "completo" });
  assert.deepEqual(devido({ caucao: 1000, itens: [it(200, "aceito")], total: 800 }), { valor: 0, motivo: "completo" }, "descontos valendo, já devolvido por inteiro");
});

test("o devido zero: os descontos que valem cobrem a caução, ou o acordo ou o resultado de R$ 0 — o motivo do zero", () => {
  assert.deepEqual(devido({ caucao: 1000, itens: [it(600, "aceito"), it(400, "aceito")] }), { valor: 0, motivo: "zero" });
  assert.deepEqual(devido({ caucao: 1000, itens: [it(1000, "contestado")], fim: { saida: "acordo", valor: 0 } }), { valor: 0, motivo: "zero" });
});
