/*
  E1453 — a regra pura do prazo do pedido (prazo-do-pedido.ts): fronteiras, mínimo e máximo do imóvel, teto da trava
  FAIXA_91_180, datas impossíveis e a PARIDADE com as duas telas do anúncio (o resumo do "Pedir para morar" e o botão
  Reservar do calendário), com a trava ligada e desligada: o que a tela deixa enviar, o servidor aceita, e só isso.
  Roda: node --test src/lib/estadia/prazo-do-pedido.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { diasDoPeriodo, erroLimitesDoContrato, erroPrazoDoPedido, maximoDoImovel, minimoDoImovel, MSG_PERIODO_SEM_DATAS } from "./prazo-do-pedido.ts";
import { resumoSolicitacao } from "../reserva-imovel.ts";
import { addDias, estadiaLabel, validarReserva } from "../availability.ts";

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

test("P2b máximo do imóvel: 121 recusado e 120 aceite num máximo de 120", () => {
  assert.equal(erroPrazoDoPedido({ dias: 121, minPeriodDays: 30, maxPeriodDays: 120 }), "Estadia máxima de 120 dias neste imóvel. Este período tem 121 dias; ajuste a entrada ou a saída.");
  assert.equal(erroPrazoDoPedido({ dias: 120, minPeriodDays: 30, maxPeriodDays: 120 }), null);
});

test("P3b o máximo lido como na tela: vazio/0/lixo = o teto; acima do teto, o teto; abaixo do mínimo, o mínimo", () => {
  for (const v of [null, undefined, 0, "", "abc"]) assert.equal(maximoDoImovel(v, 30, 180), 180, String(v));
  assert.equal(maximoDoImovel(400, 30, 180), 180);
  assert.equal(maximoDoImovel(60, 90, 180), 90);
  assert.equal(maximoDoImovel("120", 30, 180), 120);
  assert.equal(maximoDoImovel(null, 30, 90), 90, "trava desligada: o teto é 90");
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

test("P6 contrato: abaixo do mínimo e acima do máximo do imóvel recusados, nas fronteiras aceite", () => {
  assert.equal(erroLimitesDoContrato(60, 90, null), "O prazo do contrato (60 dias) fica abaixo da estadia mínima deste imóvel (90 dias).");
  assert.equal(erroLimitesDoContrato(120, 30, 90), "O prazo do contrato (120 dias) passa da estadia máxima deste imóvel (90 dias).");
  assert.equal(erroLimitesDoContrato(90, 90, 90), null);
  assert.equal(erroLimitesDoContrato(30, null, null), null);
  assert.equal(erroLimitesDoContrato(180, null, null), null);
});

test("P7 paridade com as duas telas, trava ligada e desligada: aceitam exactamente o mesmo que o servidor", () => {
  const entrada = "2027-03-01";
  let conferidos = 0;
  for (const faixa of [true, false]) {
    const teto = faixa ? 180 : 90;
    for (const minimo of [null, 30, 45, 60, 90, 120, 180, 400]) {
      for (const maximo of [null, 60, 90, 120, 180, 400]) {
        for (let dias = 1; dias <= 200; dias++) {
          const fim = addDias(entrada, dias);
          const servidor = erroPrazoDoPedido({ dias: diasDoPeriodo(entrada, fim), minPeriodDays: minimo, maxPeriodDays: maximo, teto }) === null;
          const resumo = resumoSolicitacao({ monthlyPrice: 3000, inicioDesejado: entrada, fimDesejado: fim, hoje: "2026-12-12", janela: { minDias: minimo, maxDias: maximo, faixa91a180Ativa: faixa } }).erro === null;
          const calendario = validarReserva({ checkIn: entrada, checkOut: fim, fromISO: entrada, minDias: minimo, maxDias: maximo, faixa91a180Ativa: faixa }).ok;
          const caso = `trava ${faixa ? "ligada" : "desligada"}, mínimo ${minimo}, máximo ${maximo}, ${dias} dias`;
          assert.equal(resumo, servidor, `Pedir para morar × servidor: ${caso}`);
          assert.equal(calendario, servidor, `Reservar × servidor: ${caso}`);
          conferidos++;
        }
      }
    }
  }
  assert.equal(conferidos, 2 * 8 * 6 * 200);
});

test("P8 Reservar com a trava desligada: 120 dias num imóvel sem máximo é recusado na tela (antes, 180 fixo)", () => {
  const r = validarReserva({ checkIn: "2027-03-01", checkOut: addDias("2027-03-01", 120), fromISO: "2027-03-01", minDias: 30, maxDias: null, faixa91a180Ativa: false });
  assert.equal(r.ok, false);
  assert.match(r.motivo ?? "", /Estadia máxima de 90 dias/);
  assert.equal(validarReserva({ checkIn: "2027-03-01", checkOut: addDias("2027-03-01", 120), fromISO: "2027-03-01", minDias: 30, maxDias: null, faixa91a180Ativa: true }).ok, true);
});

test("P9 o rótulo do calendário diz os limites que o Reservar aplica, com o teto em vigor", () => {
  assert.equal(estadiaLabel(null, null, true), "30 a 180 dias");
  assert.equal(estadiaLabel(null, null, false), "30 a 90 dias", "trava desligada: nunca 180 fixo");
  assert.equal(estadiaLabel(60, 120, false), "60 a 90 dias");
  assert.equal(estadiaLabel(200, null, true), "180 a 180 dias", "mínimo acima do teto lido como o teto, como no servidor");
});
