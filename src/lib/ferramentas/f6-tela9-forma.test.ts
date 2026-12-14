/*
  E1471 F6+, tela 9 na forma do mockup (veredito DEFEITO da Pista 4 à F6, comentário 7717579466: "a tela 9 está em
  tabela, e no mockup não"; a 390 a tabela rolava de lado). A tela passa a lista do mockup: cada casa com o nome, a
  barra da média dos 6 meses e "R$ X por mês". Sem tabela e sem largura mínima.
  Roda: node --test src/lib/ferramentas/f6-tela9-forma.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { barrasComparar, LARGURA_MAIOR_BARRA, TRACO_SEM_LEITURA } from "./comparar.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { formatBRL } from "../utils.ts";

const PAGINA = fonteSemComentarios(readFileSync(new URL("../../app/(dashboard)/dashboard/comparar-casas/page.tsx", import.meta.url), "utf8"));

test("B1: as barras como no mockup — a maior a 92%, as outras na proporção, a maior com a cor forte", () => {
  const casas = [{ id: "t" }, { id: "c" }, { id: "s" }];
  const b = barrasComparar(casas, new Map([["t", 3690], ["c", 2880], ["s", 3270]]));
  assert.equal(LARGURA_MAIOR_BARRA, 92);
  assert.deepEqual(b.map((x) => x.largura), [92, 72, 82]);
  assert.deepEqual(b.map((x) => x.maior), [true, false, false]);
  assert.equal(b[0].valor, `${formatBRL(3690)} por mês`);
});

test("B2: sem leitura, sem barra e com o traço; sem receita, a barra vazia e R$ 0 de verdade", () => {
  assert.deepEqual(barrasComparar([{ id: "a" }], null), [{ id: "a", largura: null, maior: false, valor: TRACO_SEM_LEITURA }]);
  const z = barrasComparar([{ id: "a" }, { id: "b" }], new Map([["a", 0]]));
  assert.deepEqual(z.map((x) => [x.largura, x.maior]), [[0, false], [0, false]]);
  assert.equal(z[1].valor, `${formatBRL(0)} por mês`);
});

test("B3: a página é a lista do mockup — sem tabela, sem rolar de lado, a barra e o valor por casa", () => {
  assert.doesNotMatch(PAGINA, /<table|<thead|<th\b|<td\b|overflow-x-auto|min-w-\[640px\]/);
  assert.match(PAGINA, /const barras = barrasComparar\(casas, medias\)/);
  assert.match(PAGINA, /data-testid="comparar-casas-lista"/);
  assert.match(PAGINA, /data-testid="comparar-casa-barra"/);
  assert.match(PAGINA, /style=\{\{ width: `\$\{b\.largura\}%` \}\}/);
  assert.match(PAGINA, /data-testid="comparar-casa-media">\s*\{b\.valor\}/);
});
