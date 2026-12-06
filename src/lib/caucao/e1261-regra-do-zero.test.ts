/*
  E1261 PR 4 — peça 3: a regra do zero, a parte pura (lote 36, 2; lote 38, C). Com o valor devido fixado em zero, a caução
  encerra sem devolução, mesmo sem nenhuma devolução registada; mas só quando os descontos já valem — o fim da disputa, o envio
  das respostas, ou o fim da janela de resposta (o relógio do E1248). Com a janela aberta, nada fecha. E o dia 30 passa sem
  pendência num caso de valor devido zero.
  Roda: node --test src/lib/caucao/e1261-regra-do-zero.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";

const N = (await import("./devolucao-nos-itens.ts")) as unknown as Record<string, unknown>;
const { estadoDosPrazos } = await import("./prazos.ts");
const encerra = (p: { valorDevido: number | null; total: number; n: number }) => (N.encerraSemDevolucaoNova as (p: unknown) => boolean)(p);
type V = { fim: { saida: string; valor: number } | null; itens: { valor: number; status: string }[]; respostasEm: string | null; avisoParecerEm: string | null; agora: Date };
const valem = (p: Partial<V>) => {
  assert.equal(typeof N.descontosValem, "function", "descontosValem existe");
  return (N.descontosValem as (p: V) => boolean)({ fim: null, itens: [], respostasEm: null, avisoParecerEm: null, agora: new Date("2026-12-10T12:00:00.000Z"), ...p });
};

test("encerra sem devolução: o devido zero fecha mesmo sem nenhuma devolução (lote 36, 2); com valor por devolver, não; o D22 fica", () => {
  assert.equal(encerra({ valorDevido: 0, total: 0, n: 0 }), true, "o devido zero, sem devolução");
  assert.equal(encerra({ valorDevido: 200, total: 0, n: 0 }), false);
  assert.equal(encerra({ valorDevido: null, total: 0, n: 0 }), false, "com a disputa aberta, não");
  assert.equal(encerra({ valorDevido: 700, total: 700, n: 1 }), true, "o D22 do PR 3 continua");
  assert.equal(encerra({ valorDevido: 700, total: 0, n: 0 }), false);
});

test("os descontos só valem com o fim da disputa, o envio das respostas, ou o fim da janela (5 × 24 h do aviso do parecer)", () => {
  const itens = [{ valor: 600, status: "proposto" }, { valor: 400, status: "proposto" }];
  assert.equal(valem({ itens, avisoParecerEm: "2026-12-08T12:00:00.000Z" }), false, "a janela aberta: o morador ainda responde");
  assert.equal(valem({ itens, avisoParecerEm: "2026-12-05T12:00:00.000Z" }), true, "a janela acabou: os sem resposta valem");
  assert.equal(valem({ itens: itens.map((i) => ({ ...i, status: "aceito" })), respostasEm: "2026-12-09T12:00:00.000Z", avisoParecerEm: "2026-12-08T12:00:00.000Z" }), true, "o envio com tudo aceito");
  assert.equal(valem({ itens: [{ valor: 1000, status: "contestado" }], respostasEm: "2026-12-09T12:00:00.000Z" }), false, "com um contestado, a disputa decide");
  assert.equal(valem({ itens: [{ valor: 1000, status: "contestado" }], fim: { saida: "acordo", valor: 0 } }), true, "o fim da disputa");
  assert.equal(valem({ itens: [] }), false, "sem parecer, nada a valer");
});

test("o dia 30 passa sem pendência com os descontos valendo que cobrem a caução; com valor a devolver, a pendência nasce", () => {
  const f = (valores: number[]) => estadoDosPrazos({
    saida: "2026-11-01", parecerEm: "2026-11-03", hoje: "2026-12-05", agora: new Date("2026-12-05T15:00:00.000Z"), avisoParecerEm: "2026-11-03T12:00:00.000Z", devolvidaEm: null, regimeAntigo: false, caucao: 1000,
    descontos: valores.map((valor, k) => ({ id: `d${k}`, valor, categoria: "dano", comodo: "Sala", fotoEntrada: "f", fotoSaida: "f", comprovante: "c", status: "aceito" as const, retiradoEm: null })),
  } as never);
  assert.equal(f([600, 400]).chave, "desconto_valendo");
  assert.equal(f([600, 400]).pendenciaDevolucao, false, "o devido zero: sem pendência");
  assert.equal(f([600, 300]).pendenciaDevolucao, true, "R$ 100 a devolver depois do dia 30: pendência");
});
