/*
  E1453 — mordida da Pista 3 no #4584 (cabeça a65d7a410). O teste do autor corre só com a trava FAIXA_91_180 LIGADA
  (o padrão): o mutante "teto do servidor fixo em 180" (erroPrazoDoPedido com e.teto ?? 180) sobrevivia — com a trava
  desligada, o servidor deixava passar 91 a 180 dias que a tela recusa. Aqui a trava vem DESLIGADA antes de qualquer
  import (cada arquivo de teste corre no seu processo): servidor e tela recusam o mesmo, dia a dia, de 1 a 200.
  Roda: node --test src/lib/estadia/e1453-trava-desligada-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.NEXT_PUBLIC_FAIXA_91_180_ATIVA = "off";
const { erroPrazoDoPedido, erroLimitesDoContrato } = await import("./prazo-do-pedido.ts");
const { validarReserva, estadiaLabel } = await import("../availability.ts");

const somar = (iso: string, d: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + d * 86_400_000).toISOString().slice(0, 10);

test("P3 trava desligada: o servidor recusa acima de 90 dias, sem o teto passado à mão", () => {
  assert.equal(erroPrazoDoPedido({ dias: 90, minPeriodDays: null, maxPeriodDays: null }), null);
  assert.match(String(erroPrazoDoPedido({ dias: 91, minPeriodDays: null, maxPeriodDays: null })), /entre 30 e 90 dias/);
  assert.match(String(erroPrazoDoPedido({ dias: 120, minPeriodDays: 60, maxPeriodDays: 180 })), /entre 30 e 90 dias/);
  assert.match(String(erroLimitesDoContrato(120, null, null)), /estadia máxima deste imóvel \(90 dias\)/);
  assert.equal(estadiaLabel(null, null), "30 a 90 dias");
  assert.equal(estadiaLabel(120, null), "90 a 90 dias", "anúncio antigo com mínimo acima do teto: lido como o teto");
});

test("P3 trava desligada: tela e servidor dão o mesmo veredito, de 1 a 200 dias, com e sem limites do imóvel", () => {
  const entrada = "2027-03-01";
  for (const [min, max] of [[null, null], [45, null], [null, 60], [120, 150]] as const) {
    for (let d = 1; d <= 200; d++) {
      const servidor = erroPrazoDoPedido({ dias: d, minPeriodDays: min, maxPeriodDays: max }) === null;
      const tela = validarReserva({ checkIn: entrada, checkOut: somar(entrada, d), fromISO: "2027-01-01", untilISO: "2028-12-31", minDias: min, maxDias: max }).ok;
      assert.equal(tela, servidor, `${d} dias, mínimo ${min}, máximo ${max}`);
    }
  }
});
