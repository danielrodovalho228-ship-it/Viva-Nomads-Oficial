/*
  E1372 — os estados que o mockup do credenciamento não desenha, decididos pelo Gerente (12/12/2026), a partir da
  auditoria de conformidade (docs/vistoria/e1372-auditoria-credenciamento.md, repositório do aplicativo):
  - E1, identidade confirmada: o aviso âmbar some, o passo 1 fica sem pílula e o medalhão leva a marca de feito.
  - E2, já é parceiro: sem o bloco dos dados de parceiro, a nota própria nos dois tamanhos, o topo sem o pedido único.
  - E4, passo 5 em teste: o " (marcada)" no título fica, é etiqueta de estado.
  - E5, marcas dos requisitos: antes de qualquer pedido lêem-se como a lista de requisitos, como no mockup. A lista só
    existe no ramo do pedido (sem credenciamento); depois do pedido a página é a do credenciado e não a mostra.
  A E3 (o ramo do credenciado no padrão do mockup) e a T1 vêm na fatia seguinte.
  Roda: node --test src/lib/vistoria/e1372-estados-decididos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { complementoPassoIdentidade, passosCumpridos } from "./telas-exibicao.ts";
import { pendenciasDoCredenciamento } from "./entrada.ts";

const PAGINA = fonteSemComentarios(readFileSync(new URL("../../app/(dashboard)/dashboard/parceiro/avaliacao/page.tsx", import.meta.url), "utf8"));
const PEDIDO = PAGINA.slice(PAGINA.indexOf("if (!cred) {"), PAGINA.indexOf("const { data: pedidos"));
const CREDENCIADO = PAGINA.slice(PAGINA.indexOf("const { data: pedidos"), PAGINA.indexOf("function ListaPassos("));
const LISTA = PAGINA.slice(PAGINA.indexOf("function ListaPassos("), PAGINA.indexOf("function PassosCredenciamento("));

test("E1: identidade confirmada — sem aviso âmbar, sem pílula no passo 1, medalhão com a marca de feito", () => {
  assert.deepEqual(pendenciasDoCredenciamento({ identidadeVerificada: true }), []);
  assert.ok(pendenciasDoCredenciamento({ identidadeVerificada: false }).length > 0);
  assert.equal(complementoPassoIdentidade("confirmada"), null);
  for (const status of [null, "solicitado", "em_teste", "ativo"] as const) {
    assert.equal(passosCumpridos({ status, identidadeVerificada: true, testeConcluido: false }).identidade, true, String(status));
  }
  // O aviso só existe com pendências; a pílula só com complemento; o medalhão troca o número pela marca quando feito.
  assert.match(PEDIDO, /\{pendencias\.length > 0 && \(\s*<div role="status" data-testid="credenciamento-pendencia"/);
  assert.match(LISTA, /const feitos = passosCumpridos\(\{ status, identidadeVerificada: identidade === "confirmada", testeConcluido: teste\.concluido \}\);/);
  assert.match(LISTA, /\? complementoIdentidade && \(/);
  assert.match(LISTA, /\{ok \? <Check className="h-4 w-4" aria-label="feito" \/> : i \+ 1\}/);
});

test("E2: já é parceiro — sem os dados de parceiro, a nota própria nos dois tamanhos, o topo sem o pedido único", () => {
  assert.match(PEDIDO, /\{!parc && \(\s*<fieldset className=\{EST\.dadosParceiro\}/);
  // A nota de quem já é parceiro não leva lg:hidden (vale no telemóvel e no computador); a do pedido único, sim.
  assert.match(PEDIDO, /\{parc \? \(\s*<p className=\{EST\.nota\}>\{NOTA_JA_PARCEIRO\}<\/p>\s*\) : \(\s*<p className=\{`\$\{EST\.nota\} lg:hidden`\}>/);
  assert.match(PEDIDO, /\{!parc && <span className="hidden lg:inline"> \{TOPO_CREDENCIAMENTO\.pedidoSo\}<\/span>\}/);
});

test("E4: o \" (marcada)\" do passo 5 fica — só com o estado em teste e a avaliação de teste marcada", () => {
  assert.match(LISTA, /const marcado = p\.chave === "teste" && status === "em_teste" && teste\.marcado;/);
  assert.match(LISTA, /\{marcado \? " \(marcada\)" : ""\}/);
});

test("E5: as marcas dos requisitos são a lista do mockup, só antes de qualquer pedido", () => {
  // No pedido (sem credenciamento), as marcas são fixas: lêem-se como a lista de requisitos.
  assert.match(PEDIDO, /\{REQUISITOS_CREDENCIAMENTO\.map\(\(r\) => \(\s*<li key=\{r\.forte\} className=\{EST\.requisito\}>\s*<span className=\{EST\.requisitoMarca\}>\s*<DesenhoMarca \/>/);
  // Com um pedido, a página é a do credenciado, que não mostra a lista: nenhuma marca fixa a ler como cumprida.
  assert.doesNotMatch(CREDENCIADO, /REQUISITOS_CREDENCIAMENTO|DesenhoMarca|requisitoMarca/);
});
