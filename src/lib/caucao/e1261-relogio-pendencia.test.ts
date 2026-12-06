/*
  E1261 PR 4 — peças 6 e 7, a parte pura (PRONTIDAO-E1261-PR4-v4, 3.4 e 3.5; casos F10, F11, F40, D17 e D18).
   - O relógio da disputa: aberta, conta até hoje; arquivada, até ao arquivamento; a retomada abre um intervalo novo, até ao
     encerramento seguinte (ou até hoje).
   - A pendência no regime dos itens segue o devido agora: com o dia 30 empurrado já passado, nasce se há valor a devolver
     agora (a parte indiscutível com a disputa aberta ou arquivada; o que falta depois do acordo), e não nasce com zero.
  Roda: node --test src/lib/caucao/e1261-relogio-pendencia.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";

const D = (await import("./disputa.ts")) as unknown as Record<string, unknown>;
const { diasDeSuspensao, estadoDosPrazos } = await import("./prazos.ts");
type I = { contestadoEm: string | null; decididoEm: string | null };
const intervalos = (p: Record<string, unknown>) => {
  assert.equal(typeof D.intervalosDaDisputaDoDesconto, "function", "intervalosDaDisputaDoDesconto existe");
  return (D.intervalosDaDisputaDoDesconto as (p: unknown) => I[])(p);
};
const contestado = [{ status: "contestado", statusAntes: null, retiradoEm: null }];
const dias = (l: I[]) => diasDeSuspensao(l);

test("o relógio: aberta conta até hoje; arquivada para no arquivamento; a retomada abre outro intervalo até hoje (F10, F40)", () => {
  const base = { contestadoEm: "2026-11-03T12:00:00.000Z", itens: contestado, hoje: "2026-12-03" };
  assert.equal(dias(intervalos({ ...base, arquivamentos: [] })), 30, "aberta: de 03/11 a 03/12");
  assert.equal(dias(intervalos({ ...base, arquivamentos: [{ arquivadaEm: "2026-11-05T12:00:00.000Z", retomadaEm: null }] })), 2, "arquivada em 05/11: para ali");
  assert.equal(dias(intervalos({ ...base, arquivamentos: [{ arquivadaEm: "2026-11-05T12:00:00.000Z", retomadaEm: "2026-11-23T12:00:00.000Z" }] })), 12, "2 dias, e de 23/11 a hoje outros 10");
  assert.equal(dias(intervalos({ ...base, encerradaEm: "2026-11-28T12:00:00.000Z", arquivamentos: [{ arquivadaEm: "2026-11-05T12:00:00.000Z", retomadaEm: "2026-11-23T12:00:00.000Z" }] })), 7, "a retomada até ao encerramento (28/11)");
  assert.deepEqual(intervalos({ ...base, itens: [{ status: "aceito", statusAntes: null, retiradoEm: null }], arquivamentos: [] }), [], "sem contestação, nada");
});

test("a pendência no regime dos itens segue o devido agora (F10, F11, D17, D18); sem o devido, como antes", () => {
  const f = (o: Record<string, unknown>) => estadoDosPrazos({
    saida: "2026-10-01", parecerEm: "2026-10-02", hoje: "2026-12-05", agora: new Date("2026-12-05T15:00:00.000Z"), avisoParecerEm: "2026-10-02T12:00:00.000Z", devolvidaEm: null, regimeAntigo: false, caucao: 1000,
    descontos: [{ id: "d1", valor: 300, categoria: "dano", comodo: "Sala", fotoEntrada: "f", fotoSaida: "f", comprovante: "c", status: "contestado", retiradoEm: null }, { id: "d2", valor: 200, categoria: "dano", comodo: "Sala", fotoEntrada: "f", fotoSaida: "f", comprovante: "c", status: "aceito", retiradoEm: null }],
    ...o,
  } as never);
  assert.equal(f({}).pendenciaDevolucao, false, "sem o devido agora (regime de antes): em disputa, não nasce");
  assert.equal(f({ devidoAgora: 500 }).pendenciaDevolucao, true, "F10: a parte indiscutível por devolver, depois do dia 30");
  assert.equal(f({ devidoAgora: 0 }).pendenciaDevolucao, false, "F11: a parte indiscutível já devolvida");
  assert.equal(f({ devidoAgora: 200 }).pendenciaDevolucao, true, "D18: o que falta depois do acordo");
  assert.equal(f({ devidoAgora: 500, suspensaoDias: 60 }).pendenciaDevolucao, false, "com o dia 30 empurrado para depois de hoje, não");
});
