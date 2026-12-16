/*
  Pista 3, mordida do #4748 (14/12/2026). O mutante Q4 tirava de diaDeBrasilia a guarda do formato ISO
  (/^\d{4}-\d{2}-\d{2}/) e nenhum teste caía: "lixo" e "2026-13-45" já davam data inválida pelo próprio Date. Mas o
  Date aceita outros formatos que não são ISO — "2026" vira 01/01/2026 em UTC (31/12/2025 em Brasília), "12/10/2026"
  vira 10 de dezembro no formato americano — e o nome do rascunho passaria a mostrar um dia que ninguém gravou. A regra
  da casa é "sem a data, só 'Rascunho sem título' (nunca data inventada)"; esta trava prende a guarda.
  Roda: node --test src/lib/anuncio/e4748-rascunho-data-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { TITULO_AUTOMATICO_DO_RASCUNHO, nomeDoRascunho } from "./cartao-rascunho.ts";

test("nomeDoRascunho: uma data que não é ISO não vira dia (o Date aceitá-la-ia)", () => {
  for (const criado of ["2026", "12/10/2026", "Dec 10 2026", "10 Dec 2026 12:00"]) {
    assert.ok(!Number.isNaN(new Date(criado).getTime()), `controle: o Date aceita ${criado}`);
    assert.equal(nomeDoRascunho(TITULO_AUTOMATICO_DO_RASCUNHO, criado), "Rascunho sem título", criado);
    assert.equal(nomeDoRascunho("", criado), "Rascunho sem título", criado);
  }
});

test("nomeDoRascunho: o ISO do banco continua a dar o dia de Brasília (controle)", () => {
  assert.equal(nomeDoRascunho(TITULO_AUTOMATICO_DO_RASCUNHO, "2026-12-10T14:00:00Z"), "Rascunho sem título, criado em 10/12/2026");
  assert.equal(nomeDoRascunho("", "2026-12-11T02:00:00+00:00"), "Rascunho sem título, criado em 10/12/2026", "23h de Brasília");
});
