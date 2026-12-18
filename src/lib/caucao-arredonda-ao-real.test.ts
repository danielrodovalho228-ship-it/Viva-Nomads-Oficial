/*
  Registo da regra do arredondamento da caução (ordem do Gerente, 18/12/2026). A regra já estava decidida e no código:
  a caução do bloco é metade do valor do bloco, no máximo 3 aluguéis no contrato (Daniel, ORDEM-DUET-302), e arredonda
  ao real inteiro, metade para cima (E1061, #4064: R$ 1.666,50 → R$ 1.667), com `Math.round(valor × 0,5)` em
  `caucaoDoBloco`. O valor de cada bloco (aluguel × meses) continua ao cêntimo. Até aqui nenhum teste prendia o
  arredondamento: as travas antigas só usam valores redondos.
  Roda: node --test --experimental-strip-types src/lib/caucao-arredonda-ao-real.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { caucaoDoBloco, planejarBlocos } from "./contrato-blocos.ts";

test("a caução arredonda ao real inteiro, metade para cima", () => {
  assert.equal(caucaoDoBloco(3001, 3000, 0), 1501, "R$ 1.500,50 → R$ 1.501 (a metade sobe)");
  assert.equal(caucaoDoBloco(2999, 3000, 0), 1500, "R$ 1.499,50 → R$ 1.500 (a metade sobe)");
  assert.equal(caucaoDoBloco(3000.98, 3000, 0), 1500, "R$ 1.500,49 → R$ 1.500 (abaixo da metade desce)");
  assert.equal(caucaoDoBloco(3001.02, 3000, 0), 1501, "R$ 1.500,51 → R$ 1.501");
  assert.equal(caucaoDoBloco(3333.33, 3333.33, 0), 1667, "R$ 1.666,665 → R$ 1.667 (o caso do E1061)");
});

test("a caução do bloco é sempre um número inteiro de reais", () => {
  for (const aluguel of [1999.99, 2500, 2777.77, 3333.33, 4333.33]) {
    for (const meses of [1, 2, 3]) {
      const c = caucaoDoBloco(aluguel * meses, aluguel, 0);
      assert.ok(Number.isInteger(c), `${meses} meses a ${aluguel}: ${c}`);
    }
  }
});

test("com aluguel em reais inteiros, a caução não passa do teto de 3 aluguéis", () => {
  assert.equal(caucaoDoBloco(5000.01, 2500, 0), 2500, "50% de um bloco de R$ 5.000,01 → R$ 2.500");
  assert.equal(caucaoDoBloco(20000, 2500, 0), 7500, "o teto corta: 3 × R$ 2.500");
  assert.equal(caucaoDoBloco(6000, 2500, 6000), 1500, "só o que falta até ao teto");
  assert.equal(caucaoDoBloco(6000, 2500, 7500), 0, "teto cheio → caução 0");
  for (const aluguel of [1999, 2500, 3001]) {
    const total = planejarBlocos(6, aluguel, 3).reduce((s, b) => s + b.caucao, 0);
    assert.ok(total <= 3 * aluguel, `6 meses a ${aluguel}: ${total}`);
  }
});

test("os valores por bloco continuam ao cêntimo; só a caução arredonda", () => {
  const blocos = planejarBlocos(4, 4333.33, 2);
  assert.equal(blocos.length, 2);
  for (const b of blocos) {
    assert.equal(b.valor, 8666.66, "aluguel × meses, ao cêntimo, sem arredondar ao real");
    assert.equal(b.caucao, 4333, "50% de R$ 8.666,66 = R$ 4.333,33 → R$ 4.333");
    assert.equal(b.desembolso, 12999.66, "valor + caução: os cêntimos do valor ficam");
  }
});
