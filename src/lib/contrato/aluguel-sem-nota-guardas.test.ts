/*
  Tela 9 do contrato (os documentos) à luz da regra única do Gerente (13/12/2026, dúvidas do #4733): o aluguel não tem
  nota fiscal, nem para CPF nem para CNPJ; todo pagamento ao proprietário gera o recibo de aluguel. Antes a tela dizia
  "recibo se for CPF, nota fiscal se for CNPJ" e, no CNPJ, mostrava "Nota fiscal a anexar" (só exibição: o anexo e a
  pendência nunca existiram no código). O servidor já emite recibo_aluguel para todo pagamento confirmado, sem olhar o
  tipo de quem recebe (fiscal/emitir.ts, emitirDoPagamento).
  Roda: node --test src/lib/contrato/aluguel-sem-nota-guardas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const regras = () => import("./telas-contrato.ts");
const harness = () => import("./f2-tela-harness/telas.ts");
const fonte = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));

const pago = { pagamentoId: "p2", tipo: "Aluguel", total: 3650, documentoId: null, anulada: false };

test("1. a regra da tela diz o recibo de aluguel de cada pagamento, sem nota fiscal nem CPF/CNPJ", async () => {
  const { TEXTO_REGRA_DOCUMENTO_FISCAL } = await regras();
  assert.equal(TEXTO_REGRA_DOCUMENTO_FISCAL, "A cada pagamento confirmado, o recibo de aluguel entra aqui.");
});

test("2. CPF e CNPJ veem a mesma tela: nenhuma 'nota fiscal', nenhum 'a anexar', nenhuma distinção de tipo", async () => {
  const h = await harness();
  for (const papel of ["proprietario", "inquilino"]) {
    const telas = ["pf", "pj", null].map((t) => h.documentos({ tipoPessoaDeQuemRecebe: t, papel }, { documentos: [], recibos: [pago] }));
    for (const html of telas) {
      assert.doesNotMatch(h.textoDe(html), /nota fiscal|a anexar|\bCPF\b|\bCNPJ\b/i);
      assert.doesNotMatch(html, /contrato-nota-a-anexar|contrato-documentos-tipo|data-tipo=/);
      assert.match(h.textoDe(html), /A cada pagamento confirmado, o recibo de aluguel entra aqui\./);
    }
    assert.equal(telas[0], telas[1], `${papel}: a tela do CPF é a do CNPJ`);
  }
});

test("3. o código da tela já não separa o documento por tipo de pessoa", () => {
  assert.doesNotMatch(fonte("lib/contrato/telas-contrato.ts"), /documentoFiscalDeQuemRecebe|"nota"/);
  assert.doesNotMatch(fonte("components/contrato/telas-do-contrato.tsx"), /documentoFiscalDeQuemRecebe|[Nn]ota fiscal/);
});

test("4. a tela bate com o servidor: todo pagamento do valor mensal confirmado gera recibo_aluguel", () => {
  assert.match(fonte("lib/fiscal/emitir.ts"), /pg\.tipo === "caucao" \? "comprovante_caucao" : "recibo_aluguel"/);
});
