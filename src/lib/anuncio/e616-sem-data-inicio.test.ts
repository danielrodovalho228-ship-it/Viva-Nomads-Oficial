/*
  E616: a prévia do Passo 9 e a Revisão tratavam a data de início VAZIA como disponibilidade imediata ("Disponível agora
  (sem data de início)") sem o dono ter dito isso. Vazio agora é "Data de início não informada", e a nota da Revisão diz
  o que o anúncio vai mostrar e como mudar. Data informada (hoje ou antes) segue "Disponível agora" — o dono afirmou.
  Cadastro v2, Lote 2 (decisões do Gerente, 11/12): a linha "Resumo" saiu da prévia e a função dela foi apagada; o teste
  da prévia saiu com ela. A regra do E616 segue na nota da Revisão (abaixo) e na página do imóvel.
  Roda: node --test src/lib/anuncio/e616-sem-data-inicio.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { NOTA_SEM_DATA_INICIO } from "./assistente-dez-etapas.ts";

test("E616: a nota da Revisão diz que a data não foi informada e o que o anúncio mostra", () => {
  assert.match(NOTA_SEM_DATA_INICIO, /^Data de início não informada/);
  // Asserção alterada (E1436 fatia 1, 11/12): a Disponibilidade é o Passo 7.
  assert.match(NOTA_SEM_DATA_INICIO, /Passo 7\.$/);
  assert.doesNotMatch(NOTA_SEM_DATA_INICIO, /^Disponível agora/);
});
