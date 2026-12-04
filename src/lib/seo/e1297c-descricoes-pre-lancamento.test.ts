/*
  E1297 (c) — as descrições de partilha/busca de /buscar e /pedidos/novo prometiam ofertas e respostas reais em pleno
  pré-lançamento. Com a chave PRE_LANCAMENTO ligada, dizem a fase; desligada, voltam ao texto de sempre.
  Roda: node --test src/lib/seo/e1297c-descricoes-pre-lancamento.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DESCRICAO_BUSCAR, DESCRICAO_PEDIDO_NOVO, descricaoBuscar, descricaoPedidoNovo } from "./descricoes-pre-lancamento.ts";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("em pré-lançamento, /buscar diz a fase e que a vitrine ainda tem anúncios de exemplo", () => {
  const d = descricaoBuscar(true);
  assert.match(d, /pré-lançamento/);
  assert.match(d, /anúncios de exemplo/);
  assert.doesNotMatch(d, /^Encontre imóveis/);
});

test("/buscar em pré-lançamento: o texto do coordenador, palavra por palavra", () => {
  assert.equal(
    descricaoBuscar(true),
    "Plataforma em pré-lançamento: vitrine de imóveis mobiliados de 30 a 180 dias. Os anúncios de exemplo vêm marcados no cartão. Filtre por cidade, preço, quartos e pelo selo Pronto para Morar.",
  );
});

test("a frase do selo só fica porque a busca filtra mesmo pelo selo Pronto para Morar (readyToLiveBadge)", () => {
  const painel = ler("lib/busca/painel-filtros.ts");
  assert.match(painel, /if \(f\.readyToLiveOnly && !p\.readyToLiveBadge\) return false;/);
  assert.match(ler("components/busca/painel-filtros-celular.tsx"), /testId="faceta-pronto"/);
});

test("em pré-lançamento, /pedidos/novo não promete respostas: diz a fase e que podem demorar", () => {
  const d = descricaoPedidoNovo(true);
  assert.match(d, /pré-lançamento/);
  assert.match(d, /podem demorar/);
  assert.doesNotMatch(d, /receba respostas de proprietários/);
});

test("com a chave desligada (lançamento), voltam os textos de sempre", () => {
  assert.equal(descricaoBuscar(false), DESCRICAO_BUSCAR);
  assert.equal(descricaoPedidoNovo(false), DESCRICAO_PEDIDO_NOVO);
  assert.match(DESCRICAO_BUSCAR, /^Encontre imóveis mobiliados para locação mensal de 30 a 180 dias/);
  assert.match(DESCRICAO_PEDIDO_NOVO, /receba respostas de proprietários com imóveis mobiliados compatíveis\.$/);
});

test("as duas páginas usam a função com a chave PRE_LANCAMENTO", () => {
  assert.match(ler("app/(public)/buscar/page.tsx"), /description: descricaoBuscar\(PRE_LANCAMENTO\),/);
  assert.match(ler("app/(public)/pedidos/novo/layout.tsx"), /description: descricaoPedidoNovo\(PRE_LANCAMENTO\),/);
});
