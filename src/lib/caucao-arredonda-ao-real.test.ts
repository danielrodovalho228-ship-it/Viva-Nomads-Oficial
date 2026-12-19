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
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { caucaoDaEstadiaEmDias, caucaoDoBloco, planejarBlocos } from "./contrato-blocos.ts";
import { tetoDaCaucaoEmReais } from "./estadia-em-dias.ts";
import { blocosDepoisDoAditivo } from "./estadia/aditivo.ts";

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

test("com aluguel em reais inteiros, o teto de 3 aluguéis corta no valor exato", () => {
  assert.equal(caucaoDoBloco(5000.01, 2500, 0), 2500, "50% de um bloco de R$ 5.000,01 → R$ 2.500");
  assert.equal(caucaoDoBloco(20000, 2500, 0), 7500, "o teto corta: 3 × R$ 2.500");
  assert.equal(caucaoDoBloco(6000, 2500, 6000), 1500, "só o que falta até ao teto");
  assert.equal(caucaoDoBloco(6000, 2500, 7500), 0, "teto cheio → caução 0");
  for (const aluguel of [1999, 2500, 3001]) {
    const total = planejarBlocos(6, aluguel, 3).reduce((s, b) => s + b.caucao, 0);
    assert.ok(total <= 3 * aluguel, `6 meses a ${aluguel}: ${total}`);
  }
});

/*
  §54 do coordenador (18/12/2026), que confirma o §39: o arredondamento nunca passa o teto. A caução é o menor entre
  (a metade do bloco, arredondada ao real, metade para cima) e (o teto de 3 aluguéis, arredondado PARA BAIXO ao real).
*/
test("§54: com aluguel em cêntimos, a caução nunca passa o teto exato (o teto arredonda para baixo)", () => {
  assert.equal(caucaoDoBloco(100000, 4333.33, 0), 12999, "teto exato R$ 12.999,99 → R$ 12.999 (antes dava R$ 13.000)");
  assert.equal(caucaoDoBloco(100000, 1000.3, 0), 3000, "teto exato R$ 3.000,90 → R$ 3.000");
  for (const aluguel of [1000.3, 1999.99, 2777.77, 3333.33, 4333.33]) {
    for (const ja of [0, 1000, 2500]) {
      const tetoExato = Math.round((aluguel * 3 - ja) * 100) / 100;
      const c = caucaoDoBloco(100000, aluguel, ja);
      assert.ok(c <= tetoExato, `${aluguel} (já ${ja}): ${c} > ${tetoExato}`);
      assert.ok(tetoExato - c < 1, `${aluguel} (já ${ja}): a diferença a favor do morador é menor que R$ 1`);
      assert.ok(Number.isInteger(c));
    }
  }
});

test("§54: a conta em dias (a do contrato) também nunca passa o teto exato", () => {
  assert.equal(caucaoDaEstadiaEmDias(180, 1999.99), 5999, "180 dias a R$ 1.999,99: teto R$ 5.999,97 → R$ 5.999 (antes R$ 6.000)");
  assert.equal(caucaoDaEstadiaEmDias(180, 2500.5), 7501, "180 dias a R$ 2.500,50: teto R$ 7.501,50 → R$ 7.501 (antes R$ 7.502)");
  assert.equal(caucaoDaEstadiaEmDias(180, 2500), 7500, "teto inteiro exato: R$ 7.500");
  for (const aluguel of [1000.3, 1999.99, 2500.5, 2777.77, 3333.33, 4333.33]) {
    for (let dias = 30; dias <= 180; dias++) {
      const c = caucaoDaEstadiaEmDias(dias, aluguel);
      assert.ok(c <= Math.round(aluguel * 300) / 100, `${dias} dias a ${aluguel}: ${c}`);
      assert.ok(Number.isInteger(c));
    }
  }
});

test("§54: um teto que é um valor inteiro exato não perde R$ 1 pelo arredondamento para baixo", () => {
  assert.equal(caucaoDoBloco(20000, 2500, 0), 7500, "teto R$ 7.500,00 → R$ 7.500");
  // 3 × 2.500,10 − 1.500,30 = R$ 6.000,00 exatos, mas a vírgula flutuante dá 5.999,999…: o floor direto daria R$ 5.999.
  assert.equal(caucaoDoBloco(20000, 2500.1, 1500.3), 6000, "teto R$ 6.000,00 → R$ 6.000, não R$ 5.999");
});

/*
  K11 (Pista 3, comentário 7858012773): o teto nunca fica negativo. Quando a caução já exigida passa o teto novo (um aditivo
  que baixa o aluguel), o que ainda cabe é 0, e o bloco novo nasce com caução 0, nunca com caução negativa.
*/
test("K11: com a caução já exigida acima do teto, o teto é 0, nunca negativo", () => {
  assert.equal(tetoDaCaucaoEmReais(2000, 9000), 0, "3 × 2.000 − 9.000 = −3.000 → 0");
  assert.equal(tetoDaCaucaoEmReais(1500, 6000), 0, "3 × 1.500 − 6.000 = −1.500 → 0");
  assert.equal(tetoDaCaucaoEmReais(2000, 6000), 0, "teto cheio por igual → 0");
  assert.equal(tetoDaCaucaoEmReais(2000, 5000), 1000, "ainda cabe R$ 1.000");
  assert.equal(caucaoDoBloco(4000, 2000, 9000), 0, "caucaoDoBloco: 0, não −3.000");
  assert.equal(caucaoDoBloco(4000, 1500, 6000), 0, "caucaoDoBloco: 0, não −1.500");
});

test("K11: um aditivo que baixa o aluguel abaixo da caução já exigida gera blocos novos com caução 0", () => {
  // Contrato de 6 meses a R$ 3.000, blocos de 2 meses (caução R$ 3.000 cada). Os dois primeiros já começaram: R$ 6.000
  // exigidos. O aditivo baixa o aluguel para R$ 1.500: o teto novo é 3 × 1.500 − 6.000 = −1.500.
  const bloco = (numero_bloco: number, inicio: string, fim: string) => ({ numero_bloco, inicio, fim, meses: 2, valor: 6000, caucao: 3000, status: "ativo" });
  const contrato = {
    valorMensal: 3000,
    ocupantes: 1,
    capacidade: 2,
    tamanhoBlocoMeses: 2,
    blocos: [bloco(1, "2026-01-01", "2026-03-01"), bloco(2, "2026-03-02", "2026-04-30"), bloco(3, "2026-05-01", "2026-06-29")],
  };
  const { manter, refazer, novos } = blocosDepoisDoAditivo(contrato, { valorMensal: { antes: 3000, depois: 1500 } }, "2026-04-15");
  assert.equal(manter.length, 2, "os dois blocos iniciados ficam");
  assert.equal(refazer.length, 1);
  assert.ok(novos.length >= 1, "o bloco por iniciar é refeito");
  for (const b of novos) {
    assert.equal(b.caucao, 0, `bloco ${b.numero_bloco}: caução ${b.caucao}`);
    assert.ok(b.caucao >= 0);
  }
  assert.equal(novos[0].valor, 3000, "o aluguel novo do bloco (1.500 × 2) fica como está");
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

test("§54: o comentário ao lado da REGRA_CAUCAO escreve a regra fechada; o texto público não muda", async () => {
  const fonte = readFileSync(join(import.meta.dirname, "caucao-regra.ts"), "utf8");
  const i = fonte.indexOf("export const REGRA_CAUCAO =");
  const antes = fonte.slice(0, i);
  const comentario = antes.slice(antes.lastIndexOf("/**"));
  for (const t of [
    "menor entre",
    "metade do aluguel da estadia, arredondada a reais inteiros, metade para cima",
    "o teto de 3 meses, arredondado para baixo a reais inteiros",
    "nunca passa o teto exato",
  ])
    assert.ok(comentario.includes(t), t);
  const { REGRA_CAUCAO } = await import("./caucao-regra.ts");
  assert.equal(REGRA_CAUCAO, "50% do aluguel da estadia, no máximo 3 vezes o valor mensal");
});
