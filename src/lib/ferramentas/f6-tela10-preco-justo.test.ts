/*
  E1471 F6+, tela 10 do mockup (O Preço Justo das minhas casas): o estado de cada casa em palavras ("Selo ativo" /
  "Sem selo"), "Fazer a comparação de <casa>" para a primeira casa que o dono pode resolver (sem o link do Airbnb ou com
  o link que não confere) e a nota de confiança. A nota do mockup diz "cai na hora"; a consulta é semanal, então diz
  que cai quando a consulta mostra o Airbnb mais barato.
  Roda: node --test src/lib/ferramentas/f6-tela10-preco-justo.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rotuloDoSelo, comparacaoAFazer, NOTA_CONFIANCA_PJ } from "./comparar.ts";

const PAGINA = readFileSync(new URL("../../app/(dashboard)/dashboard/ferramentas/preco-justo/page.tsx", import.meta.url), "utf8");

test("P1: o estado em palavras", () => {
  assert.equal(rotuloDoSelo(true), "Selo ativo");
  assert.equal(rotuloDoSelo(false), "Sem selo");
});

test("P2: a comparação a fazer — a primeira casa sem link ou com o link que não confere", () => {
  const casas = [
    { id: "a", title: "Casa Tibery", estado: "justo" as const },
    { id: "b", title: "Casa Lago", estado: "acima" as const },
    { id: "c", title: "Apto Centro", estado: "sem_link" as const },
    { id: "d", title: "Casa Santa Mônica", estado: "bloqueado" as const },
  ];
  assert.deepEqual(comparacaoAFazer(casas), { texto: "Fazer a comparação de Apto Centro", href: "/dashboard/imoveis/c/editar" });
  assert.deepEqual(comparacaoAFazer(casas.slice(3)), { texto: "Fazer a comparação de Casa Santa Mônica", href: "/dashboard/imoveis/d/editar" });
  assert.equal(comparacaoAFazer(casas.slice(0, 2)), null);
});

test("P3: a nota e a página", () => {
  assert.equal(NOTA_CONFIANCA_PJ, "Se a consulta mostrar o Airbnb mais barato, o selo cai. É isso que o torna de confiança.");
  assert.match(PAGINA, /data-testid="preco-justo-rotulo"/);
  assert.match(PAGINA, /rotuloDoSelo\(pj\.selo\)/);
  assert.match(PAGINA, /comparacaoAFazer\(/);
  assert.match(PAGINA, /data-testid="preco-justo-fazer-comparacao">\s*\{fazer\.texto\}/);
  assert.match(PAGINA, /\{NOTA_CONFIANCA_PJ\}/);
});
