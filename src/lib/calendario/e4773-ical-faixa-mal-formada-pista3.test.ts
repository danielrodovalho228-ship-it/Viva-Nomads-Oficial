/*
  Pista 3, mordida do #4773 (iCal pela ocupação única): o mutante que tira `DATA.test(f.fim)` do filtro de
  ocupacoesParaIcs sobrevivia às travas do PR. Sem ele, uma faixa com o fim fora do formato AAAA-MM-DD ("lixo" >= "2027-…"
  é verdadeiro) passa o filtro e diaSeguinte LANÇA ("Invalid time value"): o .ics inteiro cai em vez de a faixa ficar de
  fora. O mesmo para o início fora do formato: a faixa não sai.
  Roda: node --test src/lib/calendario/e4773-ical-faixa-mal-formada-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { ocupacoesParaIcs } from "./ical.ts";

const BOA = { inicio: "2027-02-01", fim: "2027-02-03" };

test("P1 fim fora do formato: a faixa fica de fora, sem lançar; a boa sai", () => {
  for (const fim of ["lixo", "2027-02-3x", "", "z"]) {
    let r: ReturnType<typeof ocupacoesParaIcs> = [];
    assert.doesNotThrow(() => {
      r = ocupacoesParaIcs([{ inicio: "2027-01-10", fim }, BOA]);
    }, `fim ${JSON.stringify(fim)}`);
    assert.deepEqual(r, [{ inicio: "2027-02-01", fim: "2027-02-04" }], `fim ${JSON.stringify(fim)}`);
  }
});

test("P2 início fora do formato: a faixa fica de fora; a boa sai", () => {
  for (const inicio of ["lixo", "2027-1-10", ""]) {
    assert.deepEqual(ocupacoesParaIcs([{ inicio, fim: "2027-01-12" }, BOA]), [{ inicio: "2027-02-01", fim: "2027-02-04" }], `início ${JSON.stringify(inicio)}`);
  }
});
