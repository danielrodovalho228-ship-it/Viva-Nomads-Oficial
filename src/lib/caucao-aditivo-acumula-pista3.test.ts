/*
  Pista 3 (QA), mordida do #4892 em e142d117f (achado fora do âmbito, pré-existente): o aditivo soma a caução de cada
  bloco novo à já exigida antes de calcular o seguinte (K14). Sem essa soma, com vários blocos novos, a caução total
  passa o teto de 3 aluguéis, e nenhum teste o via.
  Construído pela Code 6 por decisão do Gerente (19/12): o teste opcional do K14, tal como a Pista 3 o deixou
  (comentário 7859719083 do #4892).
  Roda: node --test --experimental-strip-types src/lib/caucao-aditivo-acumula-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { blocosDepoisDoAditivo } from "./estadia/aditivo.ts";

test("K14: com vários blocos novos depois de um aditivo, a caução total nunca passa 3 aluguéis", () => {
  // 6 blocos de 1 mês a R$ 3.000 (caução R$ 1.500 cada). Dois já começaram: R$ 3.000 exigidos. O aditivo baixa o
  // aluguel para R$ 2.000: cabem 3 × 2.000 − 3.000 = R$ 3.000 nos 4 blocos novos (metade de cada: R$ 1.000).
  const bloco = (n: number, inicio: string, fim: string) => ({ numero_bloco: n, inicio, fim, meses: 1, valor: 3000, caucao: 1500, status: "ativo" });
  const contrato = {
    valorMensal: 3000,
    ocupantes: 1,
    capacidade: 2,
    tamanhoBlocoMeses: 1,
    blocos: [
      bloco(1, "2026-01-01", "2026-01-30"),
      bloco(2, "2026-01-31", "2026-03-01"),
      bloco(3, "2026-03-02", "2026-03-31"),
      bloco(4, "2026-04-01", "2026-04-30"),
      bloco(5, "2026-05-01", "2026-05-30"),
      bloco(6, "2026-05-31", "2026-06-29"),
    ],
  };
  const { manter, novos } = blocosDepoisDoAditivo(contrato, { valorMensal: { antes: 3000, depois: 2000 } }, "2026-02-15");
  assert.equal(manter.length, 2);
  const mantida = manter.reduce((s, b) => s + Number(b.caucao), 0);
  const nova = novos.reduce((s, b) => s + b.caucao, 0);
  assert.equal(mantida, 3000);
  assert.ok(mantida + nova <= 3 * 2000, `caução total ${mantida + nova} passa o teto de R$ 6.000`);
  assert.equal(nova, 3000, "os blocos novos preenchem o que cabe, e nada mais");
});
