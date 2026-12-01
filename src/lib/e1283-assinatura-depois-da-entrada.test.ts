/*
  E1283 (lote 58, ORDEM-DUET 1577) — ninguém assina depois da âncora da entrada. A âncora é a da conferência (E1238):
  o instante de Brasília do dia de início na hora das instruções de entrada (23:59 sem hora). Passada a âncora, o pedido
  de código e a assinatura são recusados NO SERVIDOR com a frase do coordenador, e a tela mostra a mesma frase no lugar
  do botão de assinar.
    A1  a regra pura: fechada a partir da âncora (inclusive); aberta antes; sem âncora (sem datas) não fecha;
    A2  a frase, literal;
    A3  o pedido de código recusa com a frase ANTES de gerar o código;
    A4  a assinatura recusa com a frase ANTES de conferir o código (nada se grava nem se gasta);
    A5  a âncora lê a hora pelo leitor único (horaDeEntrada) e o início pelos blocos;
    A6  a tela: com a assinatura fechada, a frase aparece e o botão de assinar não.
  Roda: node --test src/lib/e1283-assinatura-depois-da-entrada.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assinaturaFechadaPelaEntrada, MSG_ENTRADA_PASSOU_SEM_ASSINAR } from "./contrato-assinar.ts";
import { ancoraConferencia } from "./conferencia.ts";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";

const fonte = (f: string) => fonteSemComentarios(readFileSync(f, "utf8"));
const corpoDe = (src: string, nome: string) => {
  const i = src.search(new RegExp(`(export )?(async )?function ${nome}\\(`));
  assert.ok(i >= 0, nome);
  const j = src.slice(i + 10).search(/\n(export )?(async )?function /);
  return j < 0 ? src.slice(i) : src.slice(i, i + 10 + j);
};

test("A1 — fechada a partir da âncora (inclusive), aberta antes; sem âncora não fecha", () => {
  const ancora = ancoraConferencia("entrada", { inicio: "2026-12-10", checkinAfter: "15:00" })!;
  assert.equal(ancora.toISOString(), "2026-12-10T18:00:00.000Z", "15:00 de Brasília");
  assert.equal(assinaturaFechadaPelaEntrada(ancora, ancora.getTime() - 1), false);
  assert.equal(assinaturaFechadaPelaEntrada(ancora, ancora.getTime()), true);
  assert.equal(assinaturaFechadaPelaEntrada(ancora, ancora.getTime() + 86_400_000), true);
  assert.equal(assinaturaFechadaPelaEntrada(null, Date.now()), false);
  const semHora = ancoraConferencia("entrada", { inicio: "2026-12-10", checkinAfter: null })!;
  assert.equal(semHora.toISOString(), "2026-12-11T02:59:00.000Z", "23:59 de Brasília sem hora");
});

test("A2 — a frase, literal", () => {
  assert.equal(
    MSG_ENTRADA_PASSOU_SEM_ASSINAR,
    "A data de entrada passou sem o contrato assinado. Este contrato não pode mais ser assinado: para seguir, combinem uma nova data de entrada e façam um novo fechamento.",
  );
});

const acoes = fonte("src/lib/data/contrato-assinar-actions.ts");

test("A3 — o pedido de código recusa com a frase antes de gerar o código", () => {
  const p = corpoDe(acoes, "pedirCodigoAssinaturaInterno");
  const rec = p.search(/if \(await entradaJaPassou\(admin, c\)\) return \{ ok: false, error: MSG_ENTRADA_PASSOU_SEM_ASSINAR \};/);
  const gera = p.indexOf("gerarCodigoAssinatura(");
  assert.ok(rec >= 0, "recusa no pedido de código");
  assert.ok(gera > rec, "antes de gerar o código");
});

test("A4 — a assinatura recusa com a frase antes de conferir o código", () => {
  const a = corpoDe(acoes, "assinarContrato");
  const rec = a.search(/if \(await entradaJaPassou\(admin, c\)\) return \{ ok: false, error: MSG_ENTRADA_PASSOU_SEM_ASSINAR \};/);
  const confere = a.indexOf("conferirCodigo(");
  const motivo = a.indexOf("motivoNaoPodeAssinar(");
  assert.ok(rec >= 0, "recusa na assinatura");
  assert.ok(rec > motivo && confere > rec, "depois das recusas de sempre, antes de conferir o código");
});

test("A5 — a âncora da recusa: a hora pelo leitor único, o início pelos blocos, a regra pura", () => {
  const f = corpoDe(acoes, "entradaJaPassou");
  assert.match(f, /periodoDosBlocos\(c\.contrato_blocos \?\? \[\]\)/);
  assert.match(f, /await horaDeEntrada\(admin, c\.id\)/);
  assert.match(f, /ancoraConferencia\("entrada", \{ inicio, checkinAfter: /);
  assert.match(f, /assinaturaFechadaPelaEntrada\(/);
});

test("A6 — a tela: com a assinatura fechada, a frase no lugar do botão de assinar", () => {
  const m = corpoDe(acoes, "montar");
  assert.match(m, /assinaturaFechada: /);
  const det = fonte("src/components/contrato/contrato-detalhe.tsx");
  assert.match(det, /c\.assinaturaFechada \? \(/);
  assert.match(det, /MSG_ENTRADA_PASSOU_SEM_ASSINAR/);
  assert.match(det, /data-testid="contrato-assinatura-fechada"/);
  const i = det.indexOf("c.assinaturaFechada ? (");
  const botao = det.indexOf("<AssinarContrato", i);
  const frase = det.indexOf("MSG_ENTRADA_PASSOU_SEM_ASSINAR", i);
  assert.ok(frase > i && botao > frase, "a frase no ramo fechado; o botão só no outro ramo");
});
