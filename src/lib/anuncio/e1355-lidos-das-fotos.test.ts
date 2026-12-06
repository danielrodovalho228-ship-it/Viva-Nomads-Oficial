/*
  E1355 (ORDEM-DUET-2032, arranque na 2060) — os dados que a IA leu das fotos precisam de UMA confirmação.
  O que a IA preencheu (tipo, quartos, banheiros, capacidade, título e descrição) fica marcado "Lido das suas fotos" até o
  dono confirmar: um toque "Confirmar estes dados" por etapa, ou mexer no campo. Enquanto falta, a lista do que falta
  mostra "Confirmar os dados lidos das fotos" na etapa certa (1, 4 ou 7), e a publicação é recusada. A capa fica de fora.
  Roda: node --test src/lib/anuncio/e1355-lidos-das-fotos.test.ts
*/
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  BOTAO_CONFIRMAR_LIDOS,
  CAMPOS_LIDOS,
  MARCA_LIDO,
  RECUSA_LIDOS,
  ROTULO_FALTA_LIDOS,
  confirmarCampo,
  confirmarEtapa,
  etapaDoLido,
  etapasComLidos,
  lerLidosDasFotos,
  lidosDaEtapa,
  recusaDosLidos,
} from "./lidos-das-fotos.ts";
import { fatosDaLinha, prontidaoAnuncio, type FatosAnuncio, type LinhaAnuncio } from "./prontidao.ts";
import { pendenciasParaPublicar } from "./pendencias-para-publicar.ts";
import { conferenciaAssistente } from "./assistente-dez-etapas.ts";
import { fatosDoRascunho } from "./fatos-do-rascunho.ts";
import { ETAPA } from "./etapas-ids.ts";

const LINHA: LinhaAnuncio = {
  title: "Apto 2 quartos no Santa Mônica",
  address: "Saraiva",
  city: "Uberlândia",
  bathrooms: 1,
  area_m2: 65,
  min_period_days: 30,
  monthly_price: 2900,
  garantias_aceitas: ["caucao_avista"],
  ownership_type: "own",
  sublease_authorized: true,
  description: "x".repeat(219),
  ready_to_live_badge: false,
  video_url: null,
};
const completo = (extra: Partial<FatosAnuncio> = {}): FatosAnuncio => ({ ...fatosDaLinha(LINHA, 8, "approved"), ...extra });

test("E1355 L1 — os textos da ordem, à letra", () => {
  assert.equal(MARCA_LIDO, "Lido das suas fotos");
  assert.equal(BOTAO_CONFIRMAR_LIDOS, "Confirmar estes dados");
  assert.equal(ROTULO_FALTA_LIDOS, "Confirmar os dados lidos das fotos");
  assert.equal(RECUSA_LIDOS, "Ainda falta para publicar: Confirmar os dados lidos das fotos.");
});

test("E1355 L2 — os campos lidos são seis; a capa (e o resto) fica de fora", () => {
  assert.deepEqual([...CAMPOS_LIDOS], ["tipo", "quartos", "banheiros", "capacidade", "titulo", "descricao"]);
  assert.deepEqual(lerLidosDasFotos(["capa"]), []);
  assert.deepEqual(lerLidosDasFotos(["capa", "mobiliado", "preco", "consumo", 3, null, { tipo: 1 }]), []);
});

test("E1355 L3 — a leitura do rascunho: filtra, tira repetidos, põe na ordem; ausente ou estranho = nada", () => {
  assert.deepEqual(lerLidosDasFotos(["descricao", "quartos", "quartos", "tipo"]), ["tipo", "quartos", "descricao"]);
  assert.deepEqual(lerLidosDasFotos(undefined), []);
  assert.deepEqual(lerLidosDasFotos("tipo"), []);
  assert.deepEqual(lerLidosDasFotos({ 0: "tipo" }), []);
});

test("E1355 L4 — cada campo tem a sua etapa: tipo no 1, quartos/banheiros/capacidade no 4, título e descrição no 7", () => {
  assert.equal(etapaDoLido("tipo"), "tipo");
  assert.equal(etapaDoLido("quartos"), "detalhes");
  assert.equal(etapaDoLido("banheiros"), "detalhes");
  assert.equal(etapaDoLido("capacidade"), "detalhes");
  assert.equal(etapaDoLido("titulo"), "descricao");
  assert.equal(etapaDoLido("descricao"), "descricao");
  const todos = [...CAMPOS_LIDOS];
  assert.deepEqual(lidosDaEtapa(todos, "tipo"), ["tipo"]);
  assert.deepEqual(lidosDaEtapa(todos, "detalhes"), ["quartos", "banheiros", "capacidade"]);
  assert.deepEqual(lidosDaEtapa(todos, "descricao"), ["titulo", "descricao"]);
  assert.deepEqual(etapasComLidos(todos), ["tipo", "detalhes", "descricao"]);
  assert.deepEqual(etapasComLidos(["descricao", "banheiros"]), ["detalhes", "descricao"]);
  assert.deepEqual(etapasComLidos([]), []);
});

test("E1355 L5 — um toque por etapa: confirma TODOS os campos daquela etapa, e só os dela", () => {
  const todos = [...CAMPOS_LIDOS];
  assert.deepEqual(confirmarEtapa(todos, "detalhes"), ["tipo", "titulo", "descricao"]);
  assert.deepEqual(confirmarEtapa(todos, "tipo"), ["quartos", "banheiros", "capacidade", "titulo", "descricao"]);
  assert.deepEqual(confirmarEtapa(confirmarEtapa(confirmarEtapa(todos, "tipo"), "detalhes"), "descricao"), []);
});

test("E1355 L6 — mexer num campo confirma só esse campo; campo que não é lido não muda nada", () => {
  const todos = [...CAMPOS_LIDOS];
  assert.deepEqual(confirmarCampo(todos, "quartos"), ["tipo", "banheiros", "capacidade", "titulo", "descricao"]);
  assert.deepEqual(confirmarCampo(todos, "mobiliado"), todos);
  assert.deepEqual(confirmarCampo(["quartos"], "quartos"), []);
});

test("E1355 L7 — prontidão: dado lido por confirmar segura a publicação, um item por etapa, na etapa certa", () => {
  const p = prontidaoAnuncio(completo({ lidosPorConfirmar: ["tipo", "detalhes", "descricao"] }));
  assert.equal(p.podePublicar, false);
  const itens = p.obrigatorios.filter((i) => i.key.startsWith("lidos_"));
  assert.deepEqual(
    itens.map((i) => [i.key, i.label, i.ok, i.etapa]),
    [
      ["lidos_tipo", ROTULO_FALTA_LIDOS, false, ETAPA.tipo],
      ["lidos_detalhes", ROTULO_FALTA_LIDOS, false, ETAPA.detalhes],
      ["lidos_descricao", ROTULO_FALTA_LIDOS, false, ETAPA.descricao],
    ],
  );
  assert.deepEqual(p.faltam, [ROTULO_FALTA_LIDOS, ROTULO_FALTA_LIDOS, ROTULO_FALTA_LIDOS]);
  const so4 = prontidaoAnuncio(completo({ lidosPorConfirmar: ["detalhes"] }));
  assert.deepEqual(so4.obrigatorios.filter((i) => i.key.startsWith("lidos_")).map((i) => i.key), ["lidos_detalhes"]);
  assert.equal(so4.podePublicar, false);
});

test("E1355 L8 — prontidão: tudo confirmado (lista vazia) ou sem a regra (ausente) = como antes", () => {
  for (const extra of [{ lidosPorConfirmar: [] }, {}]) {
    const p = prontidaoAnuncio(completo(extra));
    assert.equal(p.podePublicar, true);
    assert.deepEqual(p.faltam, []);
    assert.equal(p.pct, 100);
    assert.equal(p.obrigatorios.some((i) => i.key.startsWith("lidos_")), false);
  }
});

test("E1355 L9 — a lista do que falta põe o item no Passo 1, 4 e 7 (a ligação da lista leva à etapa)", () => {
  const pend = pendenciasParaPublicar(prontidaoAnuncio(completo({ lidosPorConfirmar: ["tipo", "detalhes", "descricao"] })));
  const porPasso = Object.fromEntries(pend.etapas.filter((e) => e.faltam.length).map((e) => [e.n, e.faltam]));
  assert.deepEqual(porPasso, { 1: [ROTULO_FALTA_LIDOS], 4: [ROTULO_FALTA_LIDOS], 7: [ROTULO_FALTA_LIDOS] });
  assert.equal(pend.primeiraEtapa, 1);
  assert.equal(pend.total, 3);
  const so7 = pendenciasParaPublicar(prontidaoAnuncio(completo({ lidosPorConfirmar: ["descricao"] })));
  assert.equal(so7.primeiraEtapa, 7);
});

test("E1355 L10 — a conferência do Passo 10 mostra o Tipo (que só aparece com pendência) com a linha a confirmar", () => {
  const com = conferenciaAssistente(prontidaoAnuncio(completo({ lidosPorConfirmar: ["tipo"] })));
  const tipo = com.itens.find((i) => i.id === "tipo");
  assert.ok(tipo, "o Tipo entra na lista quando tem dado lido por confirmar");
  assert.equal(tipo.ok, false);
  assert.deepEqual(tipo.faltam, [ROTULO_FALTA_LIDOS]);
  const sem = conferenciaAssistente(prontidaoAnuncio(completo()));
  assert.equal(sem.itens.some((i) => i.id === "tipo"), false);
});

test("E1355 L11 — o rascunho (fonte única do card e do editor) lê os lidos; publicado ou sem a chave, não se aplica", () => {
  const base = completo();
  assert.deepEqual(fatosDoRascunho({ lidosDasFotos: ["quartos", "titulo"] }, base).lidosPorConfirmar, ["detalhes", "descricao"]);
  assert.deepEqual(fatosDoRascunho({ lidosDasFotos: [] }, base).lidosPorConfirmar, []);
  assert.deepEqual(fatosDoRascunho({ lidosDasFotos: ["capa"] }, base).lidosPorConfirmar, []);
  assert.equal(fatosDoRascunho({}, base).lidosPorConfirmar, undefined);
  assert.equal(fatosDoRascunho({ lidosDasFotos: ["tipo"] }, base, { publicado: true }).lidosPorConfirmar, undefined);
  assert.equal(prontidaoAnuncio(fatosDoRascunho({ lidosDasFotos: ["tipo"] }, base)).podePublicar, false);
});

test("E1355 L12 — a barreira do servidor: recusa com dado lido por confirmar; o pedido (mais novo) vale sobre o rascunho", () => {
  assert.equal(recusaDosLidos({ jaPublicado: false, pedido: ["tipo"], rascunho: null }), RECUSA_LIDOS);
  assert.equal(recusaDosLidos({ jaPublicado: false, pedido: undefined, rascunho: { lidosDasFotos: ["banheiros"] } }), RECUSA_LIDOS);
  assert.equal(recusaDosLidos({ jaPublicado: false, pedido: [], rascunho: { lidosDasFotos: ["banheiros"] } }), null);
  assert.equal(recusaDosLidos({ jaPublicado: false, pedido: undefined, rascunho: null }), null);
  assert.equal(recusaDosLidos({ jaPublicado: false, pedido: ["capa"], rascunho: null }), null);
  assert.equal(recusaDosLidos({ jaPublicado: true, pedido: ["tipo"], rascunho: { lidosDasFotos: ["tipo"] } }), null);
});
