/*
  Central da equipe, fatia 2b (mockup central-equipe-sequencia-completa, tela 5 "Contestações", aprovado pelo Daniel em
  12/12/2026): "A decisão escreve-se no registo da vistoria e os dois lados a veem, com o motivo."
   - decidir a contestação do padrão mínimo exige o motivo (cerca 4), na tela, no servidor e no banco (0401);
   - o servidor decide pela função decidir_contestacao (o registo de acções na mesma transação), não grava direto;
   - os dois lados (dono e morador) leem "Decisão da Viva: <motivo>" na pendência;
   - a tela da Central diz a frase do mockup.
  Roda: node --test src/lib/central/contestacao-central.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { TEXTO_CONTESTACAO_NOTA, fraseDaDecisao, validarMotivoDaDecisao } from "./contestacao-central.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));
const ACOES = ler("../data/conforto-actions.ts");
const DECIDIR = ler("../../components/admin/decidir-contestacao.tsx");
const LINHA = ler("../../components/conforto/pendencias-conforto.tsx");
const SERVIDOR = ler("../conforto/servidor.ts");

test("o motivo da decisão: obrigatório, de 3 a 500, sem espaços nas pontas", () => {
  assert.deepEqual(validarMotivoDaDecisao(""), { ok: false, erro: "Escreva o motivo: os dois lados leem a decisão." });
  assert.deepEqual(validarMotivoDaDecisao("   "), { ok: false, erro: "Escreva o motivo: os dois lados leem a decisão." });
  assert.deepEqual(validarMotivoDaDecisao(undefined), { ok: false, erro: "Escreva o motivo: os dois lados leem a decisão." });
  assert.deepEqual(validarMotivoDaDecisao("ok"), { ok: false, erro: "O motivo precisa de pelo menos 3 letras." });
  assert.deepEqual(validarMotivoDaDecisao("x".repeat(501)), { ok: false, erro: "O motivo cabe em 500 caracteres." });
  assert.deepEqual(validarMotivoDaDecisao("  A foto da entrada mostra o chuveiro frio. "), { ok: true, motivo: "A foto da entrada mostra o chuveiro frio." });
});

test("as frases: a nota da Central e a decisão que os dois lados leem", () => {
  assert.equal(TEXTO_CONTESTACAO_NOTA, "A decisão escreve-se no registo da vistoria e os dois lados a veem, com o motivo.");
  assert.equal(fraseDaDecisao("A foto da entrada mostra o chuveiro frio."), "Decisão da Viva: A foto da entrada mostra o chuveiro frio.");
  assert.equal(fraseDaDecisao(null), null);
  assert.equal(fraseDaDecisao("  "), null);
});

test("agirNaPendencia decide pela função do banco, com o motivo validado; não grava a decisão direto", () => {
  const i = ACOES.indexOf("export async function agirNaPendencia(");
  const corpo = ACOES.slice(i, ACOES.indexOf("\nexport ", i + 10));
  const valida = corpo.search(/const motivoDecisao = acao === "decidir" \? validarMotivoDaDecisao\(extra\.motivo\) : null;\s*if \(motivoDecisao && !motivoDecisao\.ok\) return \{ ok: false, erro: motivoDecisao\.erro \};/);
  const rpc = corpo.search(/admin\.rpc\("decidir_contestacao", \{ p_autor: s\.uid, p_pendencia: pendenciaId, p_decisao: extra\.decisao, p_motivo: motivoDecisao\.motivo \}\)/);
  assert.ok(valida >= 0, "valida o motivo da decisão");
  assert.ok(rpc > valida, "decide pela função depois de validar");
  assert.doesNotMatch(corpo, /extras\.decidido_por = s\.uid/, "a decisão não grava direto");
  // As conferências de antes continuam: só o admin decide, nunca o dono; o observador da QA só lê; a transição.
  assert.match(corpo, /recusaObservador\(s\.uid\)/);
  assert.match(corpo, /transicaoPendencia\(/);
});

test("a tela da Central: o motivo vai com a decisão; a nota do mockup", () => {
  assert.match(DECIDIR, /data-testid="contestacao-motivo"/);
  assert.match(DECIDIR, /agirNaPendencia\(id, "decidir", \{ decisao, motivo \}\)/);
  assert.match(DECIDIR, /validarMotivoDaDecisao\(motivo\)/);
  assert.match(DECIDIR, /data-testid="contestacao-nota"[^>]*>\s*\{TEXTO_CONTESTACAO_NOTA\}/);
});

test("os dois lados leem a decisão com o motivo", () => {
  assert.match(SERVIDOR, /motivo_contestacao, decidido_em, motivo_decisao"/);
  assert.match(SERVIDOR, /motivo_decisao: string \| null;/);
  assert.match(LINHA, /\{fraseDaDecisao\(p\.motivo_decisao\) && \(\s*<p[^>]*data-testid="pendencia-decisao-motivo"[^>]*>\s*\{fraseDaDecisao\(p\.motivo_decisao\)\}/);
});
