/*
  E1283 (lotes 58, 60, 61 e 62) — as regras puras da rotina do contrato que ninguém assinou até à entrada.
    P1  o aviso crítico cai nas 24 h antes da âncora: a partir de âncora − 24 h (inclusive) até à âncora (exclusive);
    P2  as partes em falta: só quem não assinou (o meio assinado avisa só a outra parte);
    P3  o texto do aviso, literal, com a hora anunciada da âncora (Brasília);
    P4  o aviso do cancelamento: o assunto e o texto, literais;
    P5  o dinheiro que impede o cancelamento: um pagamento não anulado, um acerto, a taxa PAGA (a pendente ou vencida não);
    P6  as duas linhas calculadas da Central: os títulos, a ação e o filtro.
  Roda: node --test src/lib/contrato/e1283-contrato-morto.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import {
  ASSUNTO_CONTRATO_CANCELADO,
  JANELA_AVISO_ASSINATURA_MS,
  avisoDeAssinaturaDevido,
  linhaNaoAssinadoComPagamento,
  linhaTaxaACancelar,
  partesEmFalta,
  temDinheiro,
  textoAvisoAssinatura,
  textoContratoCancelado,
} from "./contrato-morto.ts";
import { FILTROS_CENTRAL } from "../admin/central-pendencias.ts";

const ANCORA = new Date("2026-12-10T18:00:00.000Z"); // 15:00 em Brasília

test("P1 — o aviso cai nas 24 h antes da âncora (de −24 h inclusive até à âncora exclusive)", () => {
  assert.equal(JANELA_AVISO_ASSINATURA_MS, 24 * 3_600_000);
  const t = ANCORA.getTime();
  assert.equal(avisoDeAssinaturaDevido(ANCORA, t - JANELA_AVISO_ASSINATURA_MS - 1), false);
  assert.equal(avisoDeAssinaturaDevido(ANCORA, t - JANELA_AVISO_ASSINATURA_MS), true);
  assert.equal(avisoDeAssinaturaDevido(ANCORA, t - 1), true);
  assert.equal(avisoDeAssinaturaDevido(ANCORA, t), false, "na âncora já não se avisa: a assinatura fechou");
  assert.equal(avisoDeAssinaturaDevido(null, t), false);
});

test("P2 — as partes em falta: só quem não assinou", () => {
  assert.deepEqual(partesEmFalta({ assinado_proprietario_em: null, assinado_inquilino_em: null }), ["proprietario", "inquilino"]);
  assert.deepEqual(partesEmFalta({ assinado_proprietario_em: "2026-12-01T10:00:00Z", assinado_inquilino_em: null }), ["inquilino"]);
  assert.deepEqual(partesEmFalta({ assinado_proprietario_em: null, assinado_inquilino_em: "2026-12-01T10:00:00Z" }), ["proprietario"]);
  assert.deepEqual(partesEmFalta({ assinado_proprietario_em: "x", assinado_inquilino_em: "y" }), []);
});

test("P3 — o texto do aviso, literal, com a hora anunciada da âncora em Brasília", () => {
  assert.equal(
    textoAvisoAssinatura("Casa do Lago", ANCORA),
    "O contrato de Casa do Lago ainda não foi assinado e a entrada é em 10/12 15:00. Assine antes disso: depois da entrada, este contrato não pode mais ser assinado.",
  );
});

test("P4 — o aviso do cancelamento: assunto e texto literais", () => {
  assert.equal(ASSUNTO_CONTRATO_CANCELADO, "Contrato cancelado");
  assert.equal(
    textoContratoCancelado("Casa do Lago"),
    "O contrato de Casa do Lago foi cancelado porque a entrada passou sem as duas assinaturas. Para seguir, combinem uma nova data de entrada e façam um novo fechamento.",
  );
});

test("P5 — o dinheiro: pagamento não anulado, acerto, taxa paga; a pendente e a vencida não", () => {
  const nada = { pagamentos: [], acertos: 0, taxa: null };
  assert.equal(temDinheiro(nada), false);
  assert.equal(temDinheiro({ ...nada, pagamentos: [{ anulado_em: null }] }), true);
  assert.equal(temDinheiro({ ...nada, pagamentos: [{ anulado_em: "2026-12-01T10:00:00Z" }] }), false);
  assert.equal(temDinheiro({ ...nada, acertos: 1 }), true);
  assert.equal(temDinheiro({ ...nada, taxa: "pago" }), true);
  assert.equal(temDinheiro({ ...nada, taxa: "pendente" }), false);
  assert.equal(temDinheiro({ ...nada, taxa: "vencido" }), false);
});

test("P6 — as duas linhas calculadas da Central", () => {
  const chaves = FILTROS_CENTRAL.map((f) => f.chave) as string[];
  assert.ok(chaves.includes("contrato_nao_assinado_com_pagamento"));
  assert.ok(chaves.includes("taxa_em_aberto_contrato_cancelado"));
  const rot = (k: string) => FILTROS_CENTRAL.find((f) => f.chave === k)!.rotulo;
  assert.equal(rot("contrato_nao_assinado_com_pagamento"), "Contrato não assinado com pagamento registrado");
  assert.equal(rot("taxa_em_aberto_contrato_cancelado"), "Taxa a cancelar de um contrato cancelado"); // E1289 acréscimo T (declarado)
  const id = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  const l1 = linhaNaoAssinadoComPagamento({ id, imovel: "Casa", ancora: ANCORA.toISOString(), motivo: "pagamento", teste: false });
  assert.equal(l1.filtro, "contrato_nao_assinado_com_pagamento");
  assert.equal(l1.titulo, "Contrato não assinado com pagamento registrado");
  assert.equal(l1.acao.href, `/admin/contratos/${id}`);
  assert.equal(l1.gravidade, "alta");
  const l2 = linhaTaxaACancelar({ id, imovel: "Casa", status: "pendente", desde: "2026-12-11T10:00:00Z", teste: true });
  assert.equal(l2.filtro, "taxa_em_aberto_contrato_cancelado");
  assert.equal(l2.titulo, "Taxa a cancelar de um contrato cancelado"); // E1289 acréscimo T (declarado)
  assert.equal(l2.teste, true);
});
