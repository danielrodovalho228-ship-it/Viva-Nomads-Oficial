/*
  E1165 (Minha conta) — levantamento do Gerente de 02/12/2026, secção 3. Todo "hoje", dia ou instante de Brasília sai
  da fonte única src/lib/datas-brasilia.ts (hojeEmBrasilia, diaBRT, dataBRT, instanteBRT): conversão de fuso de
  verdade, nunca o deslocamento fixo de −3 h nem o "-03:00"/"T03:00:00Z" escrito à mão.
  A trava em duas partes:
   (i)  nenhum ficheiro-fonte subtrai/soma 3 h fixas para achar o dia de Brasília (8 sítios no levantamento);
   (ii) nenhum ficheiro-fonte escreve "-03:00" ou "T03:00:00Z" à mão (14 ficheiros no levantamento).
  Exceções nomeadas (levantamento, secção 3): data/properties.ts (E1140) e visitas/endereco-visita.ts (folga de 3 h,
  não fuso). Mais as que o levantamento põe fora da família ou deixa à decisão — ver as listas abaixo.
  E a prova de que é fuso de verdade: um instante do horário de verão de 2018 (UTC−2), onde as 3 h fixas erram o dia.
  Roda: node --test src/lib/e1165-datas-brasilia.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { dataLonga } from "./conta/painel-avaliacoes.ts";
import { diaBrasilia } from "./notifications/proativos.ts";
import { dataCurta } from "./niveis/prova-camera.ts";
import { inicioDoDiaBrasilia } from "./agentes/central.ts";
import { diaUtil, somarDiasUteis } from "./calendario/dias-uteis.ts";
import { periodoEmInstantes } from "./fiscal/emitidos.ts";
import { janelaDoDia } from "./qa/resumo-porta.ts";
import { janelaDaLimpeza } from "./automacao/pedidos-do-evento.ts";
import { linhaDoTempo } from "./anuncio/desempenho.ts";

const SRC = join(import.meta.dirname, "..");

function fontes(dir: string): string[] {
  const out: string[] = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out.push(...fontes(p));
    else if (/\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) && !/\.d\.ts$/.test(n)) out.push(p);
  }
  return out;
}
const TODAS = fontes(SRC).map((p) => ({ rel: relative(SRC, p).split("\\").join("/"), codigo: fonteSemComentarios(readFileSync(p, "utf8")) }));

/** As duas exceções nomeadas da trava (levantamento, secção 3). */
const EXCECOES_NOMEADAS = {
  "lib/data/properties.ts": "E1140 (o hoje da listagem pública, com PR próprio)",
  "lib/visitas/endereco-visita.ts": "FOLGA_ENDERECO_MS: folga de 3 h, não fuso",
};
/**
 * Sítios adjacentes (levantamento, secção 3): instantes/fronteiras de Brasília com o mesmo −3 h fixo, "registados para
 * a decisão de âmbito". A decisão não está no levantamento: ficam fora deste PR e vão às Dúvidas. Quando a decisão
 * chegar, sai daqui o que for trocado.
 */
const ADJACENTES_EM_DUVIDA = {
  "lib/notifications/silencio.ts": "janela de silêncio 22h–7h",
  "lib/propostas/pre-aceitacao.ts": "fronteiras e prazos do pré-aceite",
  "lib/respostas/regras.ts": "horas de envio das respostas programadas",
};
/** Fora da família (ii) pelo levantamento: instante fixo de cenário, não cálculo de fuso. */
const FORA_DA_FAMILIA_II = { "lib/atendimento/viva-cenarios.ts": "dado de cenário" };

const TRES_HORAS_FIXAS = /\b3\s*\*\s*3_?600_?000\b|-\s*3\s*\*\s*H\b|\b3\s*\*\s*60\s*\*\s*60\s*\*\s*1_?000\b|\b10_?800_?000\b/;
const FUSO_A_MAO = /-03:00|T03:00:00(?:\.000)?Z/;

test("E1165 (i): nenhum ficheiro-fonte acha o dia de Brasília com 3 h fixas (só as exceções nomeadas)", () => {
  const permitidos = new Set([...Object.keys(EXCECOES_NOMEADAS), ...Object.keys(ADJACENTES_EM_DUVIDA)]);
  const achados = TODAS.filter((f) => !permitidos.has(f.rel) && TRES_HORAS_FIXAS.test(f.codigo)).map((f) => f.rel);
  assert.deepEqual(achados, [], "use hojeEmBrasilia/diaBRT/instanteBRT de lib/datas-brasilia.ts");
});

test("E1165 (ii): nenhum ficheiro-fonte escreve '-03:00' ou 'T03:00:00Z' à mão", () => {
  const permitidos = new Set(Object.keys(FORA_DA_FAMILIA_II));
  const achados = TODAS.filter((f) => !permitidos.has(f.rel) && FUSO_A_MAO.test(f.codigo)).map((f) => f.rel);
  assert.deepEqual(achados, [], "use instanteBRT(dia, hora) de lib/datas-brasilia.ts");
});

test("E1165: as exceções continuam a existir onde o levantamento as nomeou (a lista não apodrece)", () => {
  const por = new Map(TODAS.map((f) => [f.rel, f.codigo]));
  for (const rel of [...Object.keys(EXCECOES_NOMEADAS), ...Object.keys(ADJACENTES_EM_DUVIDA)]) {
    assert.ok(TRES_HORAS_FIXAS.test(por.get(rel) ?? ""), `${rel} já não tem as 3 h fixas: tire-o da lista`);
  }
  for (const rel of Object.keys(FORA_DA_FAMILIA_II)) assert.ok(FUSO_A_MAO.test(por.get(rel) ?? ""), `${rel}: tire-o da lista`);
});

test("E1165: a trava apanha as duas grafias (as duas partes não estão cegas)", () => {
  for (const s of ["new Date(t - 3 * 3_600_000)", "agora.getTime() - 3 * 3600_000", "const BRT = -3 * H;", "x - 10_800_000"]) assert.ok(TRES_HORAS_FIXAS.test(s), s);
  for (const s of ["`${d}T00:00:00-03:00`", "`${d}T03:00:00Z`", "`${d}T03:00:00.000Z`", 'const BRT = "-03:00";']) assert.ok(FUSO_A_MAO.test(s), s);
  assert.ok(!TRES_HORAS_FIXAS.test("13 * 3_600_000") && !TRES_HORAS_FIXAS.test("23 * 3_600_000"));
});

// ── Fuso de verdade: 01/12/2018 estava no horário de verão (UTC−2). 02:30Z = 00:30 do dia 1 em Brasília. ──
const VERAO = new Date("2018-12-01T02:30:00.000Z");
const HOJE = new Date("2026-12-04T02:30:00.000Z"); // 23:30 do dia 3 (UTC−3)

test("E1165 sítios (i): o dia de Brasília segue o fuso, não as 3 h fixas", () => {
  assert.equal(diaBrasilia(VERAO), "2018-12-01", "proativos.diaBrasilia");
  assert.equal(diaBrasilia(HOJE), "2026-12-03");
  assert.equal(dataLonga(VERAO.toISOString()), "1 de dezembro", "painel-avaliacoes.dataLonga");
  assert.equal(dataLonga(HOJE.toISOString()), "3 de dezembro");
  assert.equal(dataLonga("não é data"), "");
  assert.equal(dataCurta(VERAO.toISOString()), "01/12/2018", "prova-camera.dataCurta");
  assert.equal(dataCurta(HOJE.toISOString()), "03/12/2026");
  assert.equal(inicioDoDiaBrasilia(new Date("2018-12-01T12:00:00Z")).toISOString(), "2018-12-01T02:00:00.000Z", "central.inicioDoDiaBrasilia");
  assert.equal(inicioDoDiaBrasilia(new Date("2026-12-04T12:00:00Z")).toISOString(), "2026-12-04T03:00:00.000Z");
  // 03/12/2018 é segunda: 02:30Z é 00:30 de segunda em Brasília (útil); com 3 h fixas seria domingo 23:30.
  assert.equal(diaUtil(new Date("2018-12-03T02:30:00Z")), true, "dias-uteis.diaUtil");
  assert.equal(diaUtil(new Date("2026-12-07T02:30:00Z")), false, "domingo 06/12/2026 23:30");
  // Sábado 05/12/2026 → parte das 00h da segunda 07/12 (03:00Z); +1 dia útil → terça 08/12 00h.
  assert.equal(somarDiasUteis(new Date("2026-12-05T15:00:00Z"), 1).toISOString(), "2026-12-08T03:00:00.000Z");
  const [semana] = linhaDoTempo([], [], new Date("2018-12-08T02:30:00Z"), { donoId: "d", contasTeste: new Set() }, 1);
  assert.equal(semana.inicio, "2018-12-01", "desempenho.linhaDoTempo: o início da semana no dia de Brasília");
});

test("E1165 ficheiros (ii): as fronteiras saem de instanteBRT", () => {
  assert.deepEqual(periodoEmInstantes({ tipo: null, de: "2018-12-01", ate: "2018-12-01" }), { desde: "2018-12-01T02:00:00.000Z", antes: "2018-12-02T02:00:00.000Z" }, "fiscal/emitidos");
  assert.deepEqual(periodoEmInstantes({ tipo: null, de: "2026-12-01", ate: "2026-12-03" }), { desde: "2026-12-01T03:00:00.000Z", antes: "2026-12-04T03:00:00.000Z" });
  assert.deepEqual(janelaDoDia("2018-12-01"), { de: "2018-12-01T02:00:00.000Z", ate: "2018-12-02T02:00:00.000Z" }, "qa/resumo-porta");
  assert.deepEqual(janelaDoDia("2026-12-03"), { de: "2026-12-03T03:00:00.000Z", ate: "2026-12-04T03:00:00.000Z" });
  const j = janelaDaLimpeza({ saida: "2018-12-01", checkoutBefore: "11:00", proximaEntrada: null } as never);
  assert.equal(j.inicio, "2018-12-01T15:00:00.000Z", "automacao/pedidos-do-evento: saída 11:00 (UTC−2) + 2 h");
});
