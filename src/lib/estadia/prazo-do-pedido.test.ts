/*
  E1453 — a regra pura do prazo do pedido (prazo-do-pedido.ts): fronteiras, mínimo do imóvel, teto da trava FAIXA_91_180,
  datas impossíveis e a PARIDADE com a tela do anúncio (o que a tela deixa enviar, o servidor aceita).
  Roda: node --test src/lib/estadia/prazo-do-pedido.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { diasDoPeriodo, erroMinimoDoContrato, erroPrazoDoPedido, minimoDoImovel, MSG_PERIODO_SEM_DATAS } from "./prazo-do-pedido.ts";
import { resumoSolicitacao } from "../reserva-imovel.ts";
import { addDias } from "../availability.ts";

test("P1 fronteiras dos 30 aos 180: 29 e 181 recusados, 30 e 180 aceites", () => {
  assert.match(String(erroPrazoDoPedido({ dias: 29, minPeriodDays: null })), /entre 30 e 180 dias\. Este período tem 29 dias/);
  assert.match(String(erroPrazoDoPedido({ dias: 181, minPeriodDays: null })), /entre 30 e 180 dias\. Este período tem 181 dias/);
  assert.equal(erroPrazoDoPedido({ dias: 30, minPeriodDays: null }), null);
  assert.equal(erroPrazoDoPedido({ dias: 180, minPeriodDays: null }), null);
});

test("P2 mínimo do imóvel: 89 recusado e 90 aceite num mínimo de 90", () => {
  assert.equal(erroPrazoDoPedido({ dias: 89, minPeriodDays: 90 }), "Estadia mínima de 90 dias neste imóvel. Este período tem 89 dias; ajuste a entrada ou a saída.");
  assert.equal(erroPrazoDoPedido({ dias: 90, minPeriodDays: 90 }), null);
});

test("P3 o mínimo lido como na tela: vazio/0/lixo = 30; acima do teto, o teto; abaixo de 30, 30", () => {
  for (const v of [null, undefined, 0, "", "abc"]) assert.equal(minimoDoImovel(v, 180), 30, String(v));
  assert.equal(minimoDoImovel(400, 180), 180);
  assert.equal(minimoDoImovel(10, 180), 30);
  assert.equal(minimoDoImovel("60", 180), 60);
});

test("P4 com a trava FAIXA_91_180 desligada (teto 90), 91 dias é recusado", () => {
  assert.match(String(erroPrazoDoPedido({ dias: 91, minPeriodDays: null, teto: 90 })), /entre 30 e 90 dias/);
  assert.equal(erroPrazoDoPedido({ dias: 90, minPeriodDays: 120, teto: 90 }), null, "o mínimo de 120 cabe no teto de 90");
});

test("P5 datas: impossíveis, invertidas ou vazias não passam", () => {
  assert.equal(diasDoPeriodo("2027-02-30", "2027-04-30"), null);
  assert.equal(diasDoPeriodo("amanhã", "2027-04-30"), null);
  assert.equal(diasDoPeriodo("2027-03-01", "2027-03-31"), 30);
  assert.equal(erroPrazoDoPedido({ dias: null, minPeriodDays: null }), MSG_PERIODO_SEM_DATAS);
  assert.equal(erroPrazoDoPedido({ dias: -40, minPeriodDays: null }), MSG_PERIODO_SEM_DATAS);
  assert.equal(erroPrazoDoPedido({ dias: 0, minPeriodDays: null }), MSG_PERIODO_SEM_DATAS);
});

test("P6 contrato: abaixo do mínimo do imóvel recusado, no mínimo aceite", () => {
  assert.equal(erroMinimoDoContrato(60, 90), "O prazo do contrato (60 dias) fica abaixo da estadia mínima deste imóvel (90 dias).");
  assert.equal(erroMinimoDoContrato(90, 90), null);
  assert.equal(erroMinimoDoContrato(30, null), null);
});

test("P7 paridade com a tela: todo período que o resumo da tela deixa enviar, o servidor aceita", () => {
  const entrada = "2027-03-01";
  let conferidos = 0;
  for (const minimo of [null, 30, 45, 60, 90, 120, 180]) {
    for (let dias = 1; dias <= 200; dias++) {
      const fim = addDias(entrada, dias);
      const tela = resumoSolicitacao({ monthlyPrice: 3000, inicioDesejado: entrada, fimDesejado: fim, hoje: "2026-12-12", janela: { minDias: minimo, maxDias: null } });
      const servidor = erroPrazoDoPedido({ dias: diasDoPeriodo(entrada, fim), minPeriodDays: minimo });
      assert.equal(servidor === null, tela.erro === null, `mínimo ${minimo}, ${dias} dias: tela «${tela.erro}» × servidor «${servidor}»`);
      conferidos++;
    }
  }
  assert.equal(conferidos, 1400);
});
