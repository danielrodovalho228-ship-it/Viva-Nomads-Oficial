/*
  Cadastro v2 — ronda de conformidade, lote 2 (divergência #11 do levantamento, 11/12).
  O motivo do "Publicar anúncio" travado, no rodapé (computador) e por cima dele (telemóvel), diz o texto do protótipo
  aprovado: "Resolva os N itens acima para publicar." (REVISAO.publicarMotivo). O real dizia "Faltam N itens antes de
  publicar". A regra de contagem (E271) e o que se nomeia fora da lista (o aceite, as declarações) não mudam.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { motivoPublicarTravado } from "./passo10-colunas.ts";
import { REVISAO } from "../prototipos/cadastro/textos.ts";

test("cadv2 lote 2: o motivo com itens na lista é o texto aprovado do protótipo, letra a letra", () => {
  for (const n of [1, 2, 3, 7]) {
    assert.equal(motivoPublicarTravado({ faltamNaLista: n, aceitouIa: true }), REVISAO.publicarMotivo(n), `n=${n}`);
  }
});

test("cadv2 lote 2: o que fica fora da lista continua nomeado, dentro da mesma frase aprovada", () => {
  assert.equal(motivoPublicarTravado({ faltamNaLista: 2, aceitouIa: false }), "Resolva os 2 itens acima e o aceite do termo da IA para publicar.");
  assert.equal(motivoPublicarTravado({ faltamNaLista: 1, aceitouIa: false }), "Resolva o item acima e o aceite do termo da IA para publicar.");
  assert.equal(
    motivoPublicarTravado({ faltamNaLista: 1, aceitouIa: false, declaracoesForaDaLista: true }),
    "Resolva o item acima, as declarações do imóvel e o aceite do termo da IA para publicar.",
  );
  // Sem itens na lista, fica como estava (não há "acima" a resolver).
  assert.equal(motivoPublicarTravado({ faltamNaLista: 0, aceitouIa: false }), "Falta: aceite do termo da IA");
  assert.equal(motivoPublicarTravado({ faltamNaLista: 0, aceitouIa: true }), null);
});

test("cadv2 lote 2: o texto antigo não volta", () => {
  for (const n of [1, 3]) assert.doesNotMatch(motivoPublicarTravado({ faltamNaLista: n, aceitouIa: true }) ?? "", /antes de publicar/);
});
