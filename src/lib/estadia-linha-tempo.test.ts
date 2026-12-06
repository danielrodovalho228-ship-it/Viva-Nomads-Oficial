/*
  Pacote Clareza UX6 (ordem f1b437bb), item (a) — linha do tempo da estadia.
  Roda: node --test src/lib/estadia-linha-tempo.test.ts
*/
import assert from "node:assert/strict";
import { test } from "node:test";

import { montarLinhaDoTempo, formatarDiaCurto } from "./estadia-linha-tempo.ts";

test("entrada e saída trazem dia e horário (E1230: a entrada das instruções do contrato; a saída a combinar)", () => {
  // E1238 (ORDEM-DUET 1207, asserção alterada): o prazo da conferência chega pronto do servidor (a hora das instruções de
  // entrada, ou o gravado); a hora mostrada na etapa "Entrada" já não entra na conta.
  const l = montarLinhaDoTempo({ inicio: "2026-11-01", fim: "2027-01-30", checkinAfter: "14:00", prazoEntradaEm: "2026-11-03T17:00:00.000Z" });
  const [entrada, conf, saida] = l;
  assert.equal(entrada.chave, "entrada");
  assert.equal(entrada.dia, "2026-11-01");
  assert.equal(entrada.horario, "a partir das 14:00, horário de Brasília");
  assert.equal(conf.chave, "conferencia");
  assert.equal(conf.dia, "2026-11-03", "conferência de entrada vale até 48 h depois do início");
  assert.equal(conf.horario, "até 03/11 às 14:00, horário de Brasília");
  assert.equal(conf.prazo, "2026-11-03T17:00:00.000Z");
  assert.equal(saida.chave, "saida");
  // E1089 (coordenador): 30/01 é a última noite gravada; a etapa "Saída" é o dia seguinte.
  assert.equal(saida.dia, "2027-01-31");
  // E1230 (ORDEM-DUET 1207, decisão 2; asserção alterada): a saída não tem hora — "horário a combinar com o proprietário".
  assert.equal(saida.horario, "horário a combinar com o proprietário");
});

test("sem horário cadastrado, avisa que será combinado (nunca inventa hora)", () => {
  const [entrada, , saida] = montarLinhaDoTempo({ inicio: "2026-11-01", fim: "2027-01-30", checkinAfter: null });
  assert.equal(entrada.horario, "horário a combinar");
  assert.equal(saida.horario, "horário a combinar com o proprietário", "E1230: a saída sempre a combinar com o proprietário");
});

test("horário fora do formato HH:MM é ignorado", () => {
  const [entrada] = montarLinhaDoTempo({ inicio: "2026-11-01", fim: "2027-01-30", checkinAfter: "<b>x</b>" });
  assert.equal(entrada.horario, "horário a combinar");
});

test("sem datas do contrato, não monta linha do tempo", () => {
  assert.deepEqual(montarLinhaDoTempo({ inicio: null, fim: null, checkinAfter: "14:00" }), []);
});

test("dia curto em português: 01 nov", () => {
  assert.equal(formatarDiaCurto("2026-11-01"), "01 nov");
  assert.equal(formatarDiaCurto("2027-01-30"), "30 jan");
});

import { readFileSync } from "node:fs";

test("ligação: a leitura do contrato traz blocos e horários e o detalhe mostra a linha do tempo", () => {
  const acao = readFileSync(new URL("./data/contrato-assinar-actions.ts", import.meta.url), "utf8");
  // E1283 (ORDEM-DUET 1600; asserção alterada): a leitura traz também o estado dos blocos (a âncora única tira os "nao_aceito").
  assert.match(acao, /contrato_blocos\(inicio, fim, status\)/);
  // E1230 (ORDENS-DUET 1207 e 1300; asserção alterada): a hora vem do leitor único (as instruções do contrato), com a
  // porta das duas assinaturas — a leitura do contrato já não traz as colunas do anúncio.
  assert.doesNotMatch(acao, /checkin_after|checkout_before/);
  assert.match(acao, /horaParaQuemVe\(/);
  assert.match(acao, /montarLinhaDoTempo/);
  const detalhe = readFileSync(new URL("../components/contrato/contrato-detalhe.tsx", import.meta.url), "utf8");
  assert.match(detalhe, /<LinhaDoTempoEstadia etapas=\{c\.linhaDoTempo\}/);
  const tela = readFileSync(new URL("../components/contrato/linha-do-tempo-estadia.tsx", import.meta.url), "utf8");
  assert.match(tela, /href="\/dashboard\/mensagens"/);
});

test("F2: linha do tempo e seção da conferência dão o MESMO instante (fonte única)", async () => {
  const { prazoConferenciaEntrada, textoPrazoConferencia } = await import("./conferencia.ts");
  const p = { inicio: "2026-10-18", fim: "2026-12-16", checkinAfter: "15:00" };
  const prazo = prazoConferenciaEntrada({ inicio: p.inicio, checkinAfter: p.checkinAfter })!;
  // E1238 (asserção alterada): a linha do tempo recebe o prazo pronto (o mesmo instante que a seção lê do servidor).
  const conf = montarLinhaDoTempo({ ...p, prazoEntradaEm: prazo.toISOString() }).find((e) => e.chave === "conferencia")!;
  assert.equal(conf.prazo, prazo.toISOString());
  assert.equal(conf.horario, textoPrazoConferencia(prazo));
  assert.equal(conf.horario, "até 20/10 às 15:00, horário de Brasília");
  assert.equal(conf.dia, "2026-10-20");
  // a seção da conferência e o servidor usam a mesma função (sem outra conta de 48 h)
  const acoes = readFileSync(new URL("./data/conferencia-actions.ts", import.meta.url), "utf8");
  assert.match(acoes, /prazoDaJanela\("entrada", ctx\.entrada, ctx\.gravado\.entrada\)/);
  const secao = readFileSync(new URL("../components/contrato/conferencia-contrato.tsx", import.meta.url), "utf8");
  assert.match(secao, /textoPrazoConferencia\(dados\.prazoEntradaEm\)/);
  assert.doesNotMatch(secao, /toLocaleString\(/);
});
