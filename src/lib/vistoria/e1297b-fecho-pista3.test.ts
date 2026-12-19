/*
  E1297 (b) — fecho da Pista 3 (mordida do PR 4326, mutante Q4): nota de conduta 0 é uma nota (não é "sem nota") —
  a descrição diz "as avaliações feitas e a nota de conduta". Só null tira a nota da frase.
  Roda: node --test src/lib/vistoria/e1297b-fecho-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { descricaoDoAvaliador } from "./descricao-avaliador.ts";

test("Q4: nota 0 continua a ser nota de conduta na frase", () => {
  assert.equal(
    descricaoDoAvaliador({ numero: "UDI-003", cidade: "Uberlandia", credenciado: true, avaliacoesFeitas: 5, notasConduta: 5, notaConduta: 0 }), // ASSERÇÃO ALTERADA (§83): com as 5 notas
    "Avaliador credenciado nº UDI-003 da Viva Nomads em Uberlândia. Avalia imóveis mobiliados pelo checklist da Viva; o perfil mostra as avaliações feitas e a nota de conduta.",
  );
});
