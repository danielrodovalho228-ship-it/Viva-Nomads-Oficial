/*
  E1109 (ORDEM-DUET-494; achado D1 da auditoria da ORDEM-493): os Termos de uso diziam "16 a 30 imóveis, 6%; 31 ou
  mais, condição negociada" — a fonte (FAIXAS_COMISSAO_PADRAO, lib/cobranca/regra.ts) tem 16–19 = 6% e o escalão de 20
  ou mais.
  ASSERÇÃO ALTERADA (L1, coordenador 17/12): a seção 8 dos Termos deixa de escrever a escada à mão e lê a constante
  FRASE_ESCADA_TAXAS (a mesma de /para-proprietarios e /como-funciona); o escalão de cima passa a ser a linha das carteiras
  (TEXTO_CARTEIRAS: "a partir de 20 imóveis … fale com a Viva") em vez de "20 ou mais, condição negociada". A intenção do
  E1109 fica: a escada dos Termos é a da fonte, sem "16 a 30", "31 ou mais" nem Plano Gestor.
  Roda: node --test src/lib/cobranca/e1109-termos-escada.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FAIXAS_COMISSAO_PADRAO, escadaTaxasTexto } from "./regra.ts";
import { CARTEIRAS_MINIMO_IMOVEIS } from "../../config/planos.ts";
import { FRASE_ESCADA_TAXAS } from "../../config/textos-regulados.ts";

const termos = readFileSync("src/app/(public)/termos/page.tsx", "utf8");

test("E1109: a escada dos Termos é a da fonte (12/10/8/6 nas faixas 1–2 / 3–5 / 6–15 / 16–19), pela constante", () => {
  assert.equal(escadaTaxasTexto(), "1–2 imóveis: 12% · 3–5 imóveis: 10% · 6–15 imóveis: 8% · 16–19 imóveis: 6%");
  assert.equal(FAIXAS_COMISSAO_PADRAO.length, 4);
  assert.ok(FRASE_ESCADA_TAXAS.includes(escadaTaxasTexto()));
  assert.match(termos, /import \{[^}]*\bFRASE_ESCADA_TAXAS\b[^}]*\} from "@\/config\/textos-regulados"/);
  assert.match(termos, /\{FRASE_ESCADA_TAXAS\}/, "a seção 8 lê a escada da constante");
});

test("E1109: o escalão de cima começa onde a fonte diz (carteiras a partir de 20), sem as faixas antigas", () => {
  assert.equal(CARTEIRAS_MINIMO_IMOVEIS, 20);
  assert.ok(FRASE_ESCADA_TAXAS.includes(`a partir de ${CARTEIRAS_MINIMO_IMOVEIS} imóveis`));
  assert.doesNotMatch(termos, /16 a 30|31 ou mais/);
  assert.doesNotMatch(termos, /Plano Gestor/);
});
