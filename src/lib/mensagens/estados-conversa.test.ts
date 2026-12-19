/*
  Mensagens, fatia 3 — os estados da conversa (mockups mensagens-sequencia-completa, telas 11 e 15), regra pura.
  Roda: node --test --experimental-strip-types src/lib/mensagens/estados-conversa.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CORPO_PAUSADO,
  LINHA_PAUSADO,
  LINHA_RECUSADO,
  TITULO_PAUSADO,
  TITULO_RECUSADO,
  corpoRecusado,
  estadoDaConversa,
  hrefCasasParecidas,
  linhaDoRecusado,
  quandoDoEstado,
  rotuloDoPausado,
} from "./estados-conversa.ts";

const base = { papel: "inquilino" as const, contratoId: undefined, pedido: null, anuncio: null };
const AGORA = new Date("2026-12-12T18:00:00Z"); // 15:00 em Brasília

test("EC-1 (tela 11): o pedido recusado vira o estado da conversa do morador — nunca o motivo da recusa", () => {
  const e = estadoDaConversa({
    ...base,
    pedido: { status: "rejected", rejectedAt: "2026-12-12T17:05:00Z", inicioDesejado: "2027-01-10", rejectReason: "não gosto de pets" } as never,
    anuncio: { status: "active", pausaMotivo: null, cidade: "Uberlândia" },
  });
  assert.deepEqual(e, { tipo: "pedido_recusado", quando: "2026-12-12T17:05:00Z", cidade: "Uberlândia", entrada: "2027-01-10" });
  assert.ok(!JSON.stringify(e).includes("pets"), "o motivo da recusa é só do dono");
});

test("EC-2 (tela 15): o anúncio pausado vira o estado; pelo dono ou pela Viva", () => {
  assert.deepEqual(estadoDaConversa({ ...base, anuncio: { status: "paused", pausaMotivo: "dono", cidade: "Uberlândia" } }), {
    tipo: "anuncio_pausado",
    peloDono: true,
    cidade: "Uberlândia",
    entrada: null,
  });
  const viva = estadoDaConversa({ ...base, pedido: { status: "new", rejectedAt: null, inicioDesejado: "2027-02-01" }, anuncio: { status: "paused", pausaMotivo: "admin", cidade: null } });
  assert.deepEqual(viva, { tipo: "anuncio_pausado", peloDono: false, cidade: null, entrada: "2027-02-01" });
});

test("EC-3: sem estado — o lado do dono, com contrato, conversa sem anúncio, pedido em andamento, anúncio ativo ou rascunho", () => {
  const recusado = { status: "rejected", rejectedAt: null, inicioDesejado: null };
  const pausado = { status: "paused", pausaMotivo: "dono", cidade: "X" };
  assert.equal(estadoDaConversa({ ...base, papel: "proprietario", pedido: recusado, anuncio: pausado }), null);
  assert.equal(estadoDaConversa({ ...base, papel: "suporte", pedido: recusado, anuncio: pausado }), null);
  assert.equal(estadoDaConversa({ ...base, contratoId: "c1", pedido: recusado, anuncio: pausado }), null);
  assert.equal(estadoDaConversa({ ...base, pedido: { status: "new", rejectedAt: null, inicioDesejado: null }, anuncio: { status: "active", pausaMotivo: null, cidade: "X" } }), null);
  assert.equal(estadoDaConversa({ ...base, pedido: { status: "accepted", rejectedAt: null, inicioDesejado: null }, anuncio: null }), null);
  assert.equal(estadoDaConversa({ ...base, anuncio: { status: "draft", pausaMotivo: null, cidade: "X" } }), null);
  assert.equal(estadoDaConversa(base), null);
});

test("EC-4: recusado e pausado ao mesmo tempo — o recusado (é o que diz respeito ao pedido da pessoa)", () => {
  const e = estadoDaConversa({ ...base, pedido: { status: "rejected", rejectedAt: null, inicioDesejado: null }, anuncio: { status: "paused", pausaMotivo: "dono", cidade: "X" } });
  assert.equal(e?.tipo, "pedido_recusado");
});

test("EC-5: casas parecidas — a busca que a /buscar lê (local e entrada), com a data só se válida", () => {
  assert.equal(hrefCasasParecidas("Uberlândia", "2027-01-10"), "/buscar?local=Uberl%C3%A2ndia&entrada=2027-01-10");
  assert.equal(hrefCasasParecidas("Uberlândia", null), "/buscar?local=Uberl%C3%A2ndia");
  assert.equal(hrefCasasParecidas(" ", "2027-01-10"), "/buscar?entrada=2027-01-10");
  assert.equal(hrefCasasParecidas(null, "10/01/2027"), "/buscar");
});

test("EC-6: os textos do desenho, na voz da casa (do lado do morador nunca 'recusou')", () => {
  assert.equal(TITULO_RECUSADO, "Não foi desta vez");
  assert.equal(LINHA_RECUSADO, "O pedido não seguiu adiante");
  assert.doesNotMatch(`${TITULO_RECUSADO} ${LINHA_RECUSADO} ${corpoRecusado("Uberlândia", true)}`, /recus/i);
  assert.equal(corpoRecusado("Uberlândia", true), "O seu pedido ficou tratado e guardado. Quer ver casas parecidas em Uberlândia, nas mesmas datas?");
  assert.equal(corpoRecusado("Uberlândia", false), "O seu pedido ficou tratado e guardado. Quer ver casas parecidas em Uberlândia?");
  assert.equal(corpoRecusado(null, false), "O seu pedido ficou tratado e guardado. Quer ver casas parecidas?");
  assert.equal(LINHA_PAUSADO, "O anúncio foi pausado. A conversa continua aberta");
  assert.equal(TITULO_PAUSADO, "O que muda");
  assert.match(CORPO_PAUSADO, /^O anúncio saiu da busca e não recebe pedidos novos\. A sua conversa fica/);
  assert.match(CORPO_PAUSADO, /O seu pedido, se existir, fica como estava\.$/);
  assert.equal(rotuloDoPausado(true), "Anúncio pausado pelo proprietário");
  assert.equal(rotuloDoPausado(false), "Anúncio pausado");
});

test("EC-7: quando — 'Hoje, 14:05' hoje, a hora da bolha nos outros dias, nada sem data", () => {
  assert.equal(quandoDoEstado("2026-12-12T17:05:00Z", AGORA), "Hoje, 14:05");
  assert.equal(quandoDoEstado("2026-12-11T17:05:00Z", AGORA), "Ontem, 14:05");
  assert.equal(quandoDoEstado("2026-11-02T17:05:00Z", AGORA), "02/11, 14:05");
  assert.equal(quandoDoEstado(null, AGORA), null);
  assert.equal(linhaDoRecusado("2026-12-12T17:05:00Z", AGORA), "Hoje, 14:05 · O pedido não seguiu adiante");
  assert.equal(linhaDoRecusado(null, AGORA), "O pedido não seguiu adiante");
});

test("EC-8: a data do pedido só entra se for AAAA-MM-DD (nada de 'nas mesmas datas' com data ilegível)", () => {
  const e = estadoDaConversa({ ...base, pedido: { status: "rejected", rejectedAt: null, inicioDesejado: "10/03/2027" }, anuncio: null });
  assert.deepEqual(e, { tipo: "pedido_recusado", quando: null, cidade: null, entrada: null });
});
