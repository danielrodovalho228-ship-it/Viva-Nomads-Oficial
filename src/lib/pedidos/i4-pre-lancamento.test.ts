/*
  I4 — /pedidos/novo diz, em pré-lançamento, que ainda há poucos proprietários e que as respostas podem demorar.
  Trava do item. Mutantes que tem de matar (fixados pela Pista 3): aviso sem o texto; aviso fora da página do pedido;
  aviso só em parte das larguras. Cobre também a chave desligada (sem aviso).
  Roda: node --test src/lib/pedidos/i4-pre-lancamento.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AVISO_PEDIDO_PRE_LANCAMENTO, avisoPedidoPreLancamento } from "./pre-lancamento.ts";

const pagina = readFileSync(new URL("../../app/(public)/pedidos/novo/page.tsx", import.meta.url), "utf8");
const TESTID = 'data-testid="pedido-aviso-pre-lancamento"';

/** A tag de abertura do elemento do aviso. */
function tagDoAviso(): string {
  const i = pagina.indexOf(TESTID);
  assert.ok(i > 0, "o aviso existe na página do pedido");
  return pagina.slice(pagina.lastIndexOf("<", i), pagina.indexOf(">", i) + 1);
}

test("I4: o texto existe, não é vazio e fala do pré-lançamento", () => {
  assert.ok(AVISO_PEDIDO_PRE_LANCAMENTO.trim().length > 40);
  assert.match(AVISO_PEDIDO_PRE_LANCAMENTO, /pré-lançamento/);
  assert.match(AVISO_PEDIDO_PRE_LANCAMENTO, /podem demorar/);
});

test("I4: a chave decide — ligada mostra o texto, desligada não mostra nada", () => {
  assert.equal(avisoPedidoPreLancamento(true), AVISO_PEDIDO_PRE_LANCAMENTO);
  assert.equal(avisoPedidoPreLancamento(false), null);
});

test("I4 (mutante 'sem o texto'): o elemento renderiza a constante do aviso", () => {
  const i = pagina.indexOf(TESTID);
  const fim = pagina.indexOf("</p>", i);
  assert.ok(fim > i);
  assert.match(pagina.slice(i, fim), /\{avisoPreLancamento\}/);
  assert.match(pagina, /const avisoPreLancamento = avisoPedidoPreLancamento\(PRE_LANCAMENTO\);/);
});

test("I4 (mutante 'fora da página'): o aviso está dentro do formulário do pedido, fora do painel lateral", () => {
  const formulario = pagina.indexOf('data-testid="pedido-formulario"');
  const form = pagina.indexOf("<form", formulario);
  const aviso = pagina.indexOf(TESTID);
  assert.ok(formulario > 0 && aviso > formulario && aviso < form, "entre o início do formulário e o <form>");
  // Asserção alterada (E1418 conformidade, peça 2, 17/12): o herói «pedido-lateral» saiu (peça 1) e o painel lateral do
  // computador é agora o <aside> «É isto que os proprietários veem»; o aviso continua fora de qualquer painel lateral.
  for (const lado of ['data-testid="pedido-lateral"', 'data-testid="pedido-o-que-veem"']) {
    const i = pagina.indexOf(lado);
    if (i < 0) continue;
    const ini = pagina.lastIndexOf("<aside", i);
    const fim = pagina.indexOf("</aside>", i);
    assert.ok(!(aviso > ini && aviso < fim), `não está no painel lateral (${lado})`);
  }
});

test("I4 (mutante 'só em parte das larguras'): nenhuma classe esconde o aviso por largura", () => {
  const tag = tagDoAviso();
  assert.doesNotMatch(tag, /(^|[\s"])((sm|md|lg|xl|2xl):)?hidden\b/);
  assert.doesNotMatch(tag, /\b(sm|md|lg|xl|2xl):(block|flex|inline|grid)\b/);
  // e o bloco que o contém (do início do formulário até o aviso) não abre nenhum contêiner escondido por largura
  const formulario = pagina.indexOf('data-testid="pedido-formulario"');
  const trecho = pagina.slice(pagina.lastIndexOf("<", formulario), pagina.indexOf(TESTID));
  assert.doesNotMatch(trecho, /className="[^"]*\b((sm|md|lg|xl|2xl):)?hidden\b/);
});
