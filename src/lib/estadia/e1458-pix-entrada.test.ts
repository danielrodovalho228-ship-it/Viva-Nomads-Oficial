/*
  Defeito 2 da prova ao vivo do Gerente (15/12): a superfície do Pix do morador (E1458, #4683) não aparece em nenhuma
  tela do morador. Diagnóstico (publicado no PR): a tela /dashboard/estadia/[id]/pagar existe, mas (a) está atrás da
  chave PIX_MORADOR_ATIVO, desligada por omissão — ao vivo a página é 404, de propósito, porque hoje o morador paga direto
  ao proprietário (E641) e a cobrança real depende de uma decisão do Daniel; e (b) NENHUMA superfície liga para ela,
  nem com a chave ligada: o morador só lá chegava escrevendo o endereço. O (a) não é desvio; o (b) é.
  Cura: com a chave ligada, o item "1º pagamento" do "Antes da entrada" (página da estadia e Início, uma fonte só) dá ao
  morador a ação "Pagar com o Pix". Com a chave desligada nada muda.
  Roda: node --test --experimental-strip-types src/lib/estadia/e1458-pix-entrada.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { ACAO_CONFIRMAR_NO_ITEM, checklistAntesDaEntrada, type EstadoChecklist } from "./estadia.ts";

const RAIZ = join(import.meta.dirname, "../../..");
const PIX = "/dashboard/estadia/ct-1/pagar";
const base: EstadoChecklist = {
  assinadoProprietario: true,
  assinadoInquilino: true,
  primeiroPagamento: false,
  caucao: "pendente",
  conferencia: { estado: null, prazo: null },
  ocupantes: { preenchidos: 1, previstos: 1 },
  instrucoesPublicadas: true,
};
const pagamento = (e: EstadoChecklist, papel: "proprietario" | "inquilino") => checklistAntesDaEntrada(e, papel).find((i) => i.chave === "primeiro_pagamento")!;

test("PE-1: chave ligada, morador à espera do 1º pagamento: a ação leva ao Pix", () => {
  assert.deepEqual(pagamento({ ...base, pixHref: PIX }, "inquilino").acao, { rotulo: "Pagar com o Pix", href: PIX });
});

test("PE-2: o proprietário nunca recebe a ação do Pix do morador", () => {
  assert.equal(pagamento({ ...base, pixHref: PIX }, "proprietario").acao, undefined);
});

test("PE-3: registrado pelo dono (estado do meio) fica a confirmação; confirmado não tem ação", () => {
  assert.deepEqual(pagamento({ ...base, pixHref: PIX, primeiroPagamentoRegistrado: true }, "inquilino").acao, { ...ACAO_CONFIRMAR_NO_ITEM });
  assert.equal(pagamento({ ...base, pixHref: PIX, primeiroPagamento: true, primeiroPagamentoRegistrado: true }, "inquilino").acao, undefined);
  // Confirmado sem a marca de registrado (linhas antigas): também sem ação.
  assert.equal(pagamento({ ...base, pixHref: PIX, primeiroPagamento: true }, "inquilino").acao, undefined);
});

test("PE-4: chave desligada (sem pixHref): nada muda — sem ação e o mesmo texto", () => {
  const i = pagamento(base, "inquilino");
  assert.equal(i.acao, undefined);
  assert.equal(i.detalhe, "Ainda não registrado e confirmado.");
});

test("PE-5: a fonte única do checklist só dá o endereço do Pix com a chave ligada", () => {
  const src = fonteSemComentarios(readFileSync(join(RAIZ, "src/lib/data/estadia.ts"), "utf8"));
  assert.match(src, /pixHref: pixMoradorAtivo\(\) \? `\/dashboard\/estadia\/\$\{c\.id\}\/pagar` : undefined/);
});
