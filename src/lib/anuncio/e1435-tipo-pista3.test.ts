/*
  Pista 3 (mordida do #4601, E1435) — o que a trava do autor deixava passar:
    P3-1  o rascunho com o tipo ESCOLHIDO e outras marcas da análise (título, descrição — o caso do rascunho 82eb65d7)
          não fica com o Passo 1 pendente: só a marca "tipo" faz o tipo contar como sugerido;
    P3-2  o tipo só com espaços conta como vazio;
    P3-3  o item "tipo" leva o dono ao Passo 1 (o "corrigir" da lista do que falta usa item.etapa), não a outro passo;
    P3-4  o rótulo do que falta é o título do Passo 1.
  Roda: node --test src/lib/anuncio/e1435-tipo-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fatosDoRascunho } from "./fatos-do-rascunho.ts";
import { prontidaoAnuncio, type FatosAnuncio } from "./prontidao.ts";
import { ETAPA } from "./etapas-ids.ts";
import { ETAPAS_ASSISTENTE } from "./assistente-dez-etapas.ts";

const BASE: FatosAnuncio = {
  enderecoOk: true, detalhesOk: true, periodoOk: true, fotos: 8, titulo: "Casa no Santa Mônica", preco: 2900, garantiaOk: true,
  sublocacaoOk: true, privacidadeOk: true, documento: "approved", descricao: "x".repeat(80), selo: false, video: false,
};
const itemTipo = (d: Record<string, unknown>) => prontidaoAnuncio(fatosDoRascunho(d, BASE)).obrigatorios.find((o) => o.key === "tipo");

test("P3-1 tipo escolhido com outras marcas da análise (título, descrição): o Passo 1 não fica pendente", () => {
  assert.equal(fatosDoRascunho({ propertyType: "apartamento", sugeridos: ["titulo", "descricao"] }, BASE).tipoOk, true);
  assert.equal(itemTipo({ propertyType: "apartamento", sugeridos: ["titulo", "descricao"] }), undefined);
  assert.equal(fatosDoRascunho({ propertyType: "apartamento", sugeridos: ["titulo", "tipo"] }, BASE).tipoOk, false);
});

test("P3-2 o tipo só com espaços conta como vazio", () => {
  assert.equal(fatosDoRascunho({ propertyType: "   ", sugeridos: [] }, BASE).tipoOk, false);
});

test("P3-3 o item do tipo leva ao Passo 1 (o 'corrigir' usa item.etapa)", () => {
  const item = itemTipo({ propertyType: "" });
  assert.ok(item);
  assert.equal(item.etapa, ETAPA.tipo);
  assert.equal(ETAPAS_ASSISTENTE.find((e) => e.prontidao.includes("tipo"))?.n, 1);
});

test("P3-4 o rótulo do que falta é o título do Passo 1", () => {
  assert.equal(itemTipo({ propertyType: "" })?.label, ETAPAS_ASSISTENTE[0].titulo);
  assert.equal(ETAPAS_ASSISTENTE[0].titulo, "Tipo do imóvel");
});
