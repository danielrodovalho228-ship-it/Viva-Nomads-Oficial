/*
  E619: o "Faltam 7 itens" da Revisão não fechava à primeira leitura — a lista mostrava 3 linhas (Fotos; Comodidades com 3
  subitens; Regras) e as seções Documento e Declarações; o 7 só saía contando subitens e seções. E o aceite do termo da
  IA, um oitavo bloqueador, só aparecia no título. Agora uma linha logo abaixo do título faz a conta à vista.
  Roda: node --test src/lib/anuncio/e619-conta-da-revisao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contaDaConferencia } from "./passo10-colunas.ts";
import { conferenciaAssistente, faltamNaConferencia } from "./assistente-dez-etapas.ts";
import { prontidaoAnuncio, type FatosAnuncio } from "./prontidao.ts";
import { pendenciasParaPublicar } from "./pendencias-para-publicar.ts";

const fatos: FatosAnuncio = {
  enderecoOk: true, detalhesOk: true, periodoOk: true, fotos: 3, titulo: "Apto", preco: 3000, garantiaOk: true,
  sublocacaoOk: true, privacidadeOk: false, operacao: "own", documento: "none", descricao: "x".repeat(80),
  qualificacaoOk: false, tipoEntradaOk: false, internetOk: false, confortoFaltam: 12, selo: false, video: false,
};

test("E619: o caso da reprova — 7 itens em 4 passos (E1436: documento e declarações no Passo 9), e o aceite à parte", () => {
  const c = conferenciaAssistente(prontidaoAnuncio(fatos));
  assert.equal(faltamNaConferencia(c), 7);
  const conta = contaDaConferencia({ itens: c.itens, pendentesNaRevisao: c.pendentesNaRevisao, aceitouIa: false });
  // Asserção alterada (E1436 fatia 1, 11/12): o documento e as declarações são itens do Passo 9 (Documentos e confiança), na lista; o total segue 7.
  assert.equal(conta, "A conta: 7 itens em 4 passos da lista. Também falta o aceite do termo da IA, no fim desta coluna.");
});

test("E619: só uma das partes, e nada faltando", () => {
  assert.equal(
    contaDaConferencia({ itens: [{ ok: false, faltam: ["8 fotos"] }], pendentesNaRevisao: [], aceitouIa: true }),
    "A conta: 1 item em 1 passo da lista.",
  );
  assert.equal(contaDaConferencia({ itens: [], pendentesNaRevisao: ["Documento"], aceitouIa: true }), "A conta: 1 no “Antes de publicar”.");
  assert.equal(contaDaConferencia({ itens: [], pendentesNaRevisao: [], aceitouIa: false }), null);
  assert.equal(contaDaConferencia({ itens: [], pendentesNaRevisao: [], aceitouIa: true }), null);
});

test("E619: a Revisão mostra a conta logo abaixo do título da lista", () => {
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): a lista do desenho aprovado mostra CADA item que falta, por passo
  // (o Passo 10 incluído: quem opera, o documento, as declarações), e o título conta esses mesmos itens — o N fecha à
  // primeira leitura sem a linha da conta. O aceite fora da lista vai no motivo do botão travado (e no título, E557).
  const tela = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/etapa-revisar.tsx", import.meta.url), "utf8");
  // Asserção alterada (etapa 10: um "Resolver" por item, 11/12): cada item vem da prontidão de pendenciasParaPublicar.
  assert.match(tela, /impede\.filter\(\(i\) => etapaDoItemProntidao\(i\.key\)\.n === e\.n\)/);
  const pagina = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx", import.meta.url), "utf8");
  // Asserção alterada (etapa 10, 11/12): a revisão recebe pendenciasParaPublicar inteira e conta o que mostra.
  assert.match(pagina, /pendencias=\{pendencias\}/);
  assert.match(tela, /total=\{impede\.length\}/);
  const p = pendenciasParaPublicar(prontidaoAnuncio(fatos));
  assert.equal(p.total, p.etapas.reduce((n, e) => n + e.faltam.length, 0), "o título conta as linhas da lista");
  assert.equal(p.total, faltamNaConferencia(conferenciaAssistente(prontidaoAnuncio(fatos))), "o mesmo N do motivo");
});
