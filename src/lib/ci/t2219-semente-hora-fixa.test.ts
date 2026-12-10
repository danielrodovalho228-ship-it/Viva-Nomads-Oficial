/*
  ORDEM-DUET-2246 — trava da semente da t2219 (a falha da fatia 8 do #4481, ORDEM-DUET-2245).
  A visita "agendado" da t2219 era gravada para "agora − 2 h"; o painel do avaliador conta as visitas de HOJE pelo dia
  de Brasília (diaBRT). Semeada entre 00h00 e 02h00 de Brasília, a visita caía no dia anterior e "Você tem N visitas
  hoje" virava "Você não tem visita hoje". Correcção: a visita fica marcada para uma HORA FIXA do dia de hoje em
  Brasília (visitaHojeBRT, 15h00).
  1. A spec grava a visita "agendado" com visitaHojeBRT(), não com horas(...).
  2. Executado: as funções reais do painel (resumoDoPainel, fraseVisitasHoje) com os pedidos como o beforeAll os grava,
     semeados nos horários que falhavam (23h59–01h59) e nos que passavam, e a página aberta no mesmo dia.
  Roda: node --test src/lib/ci/t2219-semente-hora-fixa.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resumoDoPainel, fraseVisitasHoje, type PedidoDoPainel } from "../vistoria/painel-avaliador.ts";
import { diaBRT } from "../datas-brasilia.ts";
import { visitaHojeBRT, HORA_DA_VISITA_BRT } from "../../../tests/e2e/fixtures/visita-hoje-brt.ts";

const SPEC = readFileSync(new URL("../../../tests/e2e/specs/t2219-e1079-telas-dos-avaliadores-como-os-mockups.spec.ts", import.meta.url), "utf8");
const MOCKUP = /Você tem \d+ visitas? hoje/;

/** Os pedidos como o beforeAll da t2219 os grava, com o relógio do beforeAll em `semeadoEm`. */
function pedidosDoBeforeAll(semeadoEm: Date): PedidoDoPainel[] {
  const horas = (h: number) => new Date(semeadoEm.getTime() + h * 3_600_000).toISOString();
  const base = { recebido_marcado_em: null, valor_tabela: 250, valor_proposto: null, teste: true };
  return [
    { ...base, status: "designado", agendado_para: null, proposta_aceita_em: null },
    { ...base, status: "agendado", agendado_para: visitaHojeBRT(semeadoEm), proposta_aceita_em: horas(-28) },
    { ...base, status: "realizada", agendado_para: horas(-3), proposta_aceita_em: horas(-48) },
  ] as PedidoDoPainel[];
}

test("t2219: a visita 'agendado' é gravada com visitaHojeBRT(), não relativa ao momento da corrida", () => {
  const linha = SPEC.split("\n").find((l) => /^\s*agendado:\s*\{\s*status:\s*"agendado"/.test(l));
  assert.ok(linha, "a linha da semente 'agendado' existe");
  assert.match(linha, /agendado_para:\s*visitaHojeBRT\(\)/);
  assert.doesNotMatch(linha, /agendado_para:\s*horas\(/);
  assert.match(SPEC, /import \{[^}]*\bvisitaHojeBRT\b[^}]*\} from "\.\.\/fixtures\/visita-hoje-brt"/);
});

test("visitaHojeBRT: 15h00 do dia de Brasília do instante dado, em qualquer hora do dia", () => {
  assert.equal(HORA_DA_VISITA_BRT, "15:00");
  assert.equal(visitaHojeBRT(new Date("2026-12-10T03:00:00Z")), "2026-12-10T18:00:00.000Z"); // 00h00 BRT
  assert.equal(visitaHojeBRT(new Date("2026-12-10T02:59:00Z")), "2026-12-09T18:00:00.000Z"); // 23h59 BRT do dia 9
  assert.equal(visitaHojeBRT(new Date("2026-12-11T02:59:59Z")), "2026-12-10T18:00:00.000Z"); // 23h59:59 BRT do dia 10
});

// Semeado em (BRT), aberto em (BRT): os horários que falhavam com "agora − 2 h" e os que passavam.
const CASOS: [string, string, string][] = [
  ["23h59 (falhava)", "2026-12-10T02:59:00Z", "2026-12-10T02:59:40Z"],
  ["00h00 (falhava)", "2026-12-10T03:00:00Z", "2026-12-10T03:01:00Z"],
  ["00h04 (falhava; a fatia 8)", "2026-12-10T03:04:00Z", "2026-12-10T03:05:00Z"],
  ["01h00 (falhava)", "2026-12-10T04:00:00Z", "2026-12-10T04:01:00Z"],
  ["01h59 (falhava)", "2026-12-10T04:59:00Z", "2026-12-10T05:00:00Z"],
  ["23h36 (passava)", "2026-12-10T02:36:00Z", "2026-12-10T02:37:00Z"],
  ["02h00 (passava)", "2026-12-10T05:00:00Z", "2026-12-10T05:01:00Z"],
  ["11h00 (passava)", "2026-12-10T14:00:00Z", "2026-12-10T14:01:00Z"],
  ["15h30, depois da visita (passava)", "2026-12-10T18:30:00Z", "2026-12-10T18:31:00Z"],
];
for (const [rotulo, semeado, aberto] of CASOS) {
  test(`painel do avaliador com a semente nova — semeado às ${rotulo}: "Você tem 1 visita hoje"`, () => {
    const agora = new Date(aberto);
    assert.equal(diaBRT(semeado), diaBRT(agora), "o caso abre a página no mesmo dia de Brasília da semente");
    const r = resumoDoPainel(pedidosDoBeforeAll(new Date(semeado)), 0, agora);
    assert.equal(r.visitasHoje, 1);
    assert.match(fraseVisitasHoje(r.visitasHoje), MOCKUP);
  });
}

/*
  ORDEM-DUET-2247 — fecha de vez: o teste do painel REGRAVA a hora da visita (visitaHojeBRT) logo antes de abrir a
  página, por comVisitaDeHoje. Se a meia-noite de Brasília passar entre a regravação e o fim da abertura, regrava e abre
  outra vez (o dia do início e do fim da abertura têm de ser o mesmo).
*/
import { comVisitaDeHoje } from "../../../tests/e2e/fixtures/visita-hoje-brt.ts";

test("t2219: o teste do painel regrava a visita com comVisitaDeHoje antes de abrir /dashboard/parceiro/avaliacao", () => {
  const ini = SPEC.indexOf('test("avaliador-painel:');
  assert.ok(ini > 0, "o teste do painel existe");
  const corpo = SPEC.slice(ini, SPEC.indexOf("\n  });", ini));
  const i = corpo.indexOf("comVisitaDeHoje(");
  const g = corpo.indexOf('a.goto("/dashboard/parceiro/avaliacao"');
  assert.ok(i > 0 && g > i, "o goto do painel acontece dentro do comVisitaDeHoje");
  assert.match(corpo, /from\("vistoria_pedidos"\)\.update\(\{ agendado_para: iso \}\)\.eq\("id", pedidos\.agendado!?\)/);
  assert.ok(corpo.indexOf("temTudo(") > g, "a leitura do painel vem depois da abertura");
  assert.match(SPEC, /import \{[^}]*\bcomVisitaDeHoje\b[^}]*\} from "\.\.\/fixtures\/visita-hoje-brt"/);
});

/** Corre comVisitaDeHoje com um relógio simulado e o painel real: `abrir` renderiza no instante do relógio. */
async function painelAberto(semeadoEm: string, relogios: string[]): Promise<{ frase: string; aberturas: number }> {
  const pedidos = pedidosDoBeforeAll(new Date(semeadoEm));
  const fila = relogios.map((x) => new Date(x));
  let ultimo = fila[0];
  const relogio = () => { ultimo = fila.length > 1 ? fila.shift()! : fila[0]; return ultimo; };
  let frase = ""; let aberturas = 0;
  await comVisitaDeHoje(
    async (iso) => { pedidos[1] = { ...pedidos[1], agendado_para: iso }; },
    async () => { aberturas++; frase = fraseVisitasHoje(resumoDoPainel(pedidos, 0, relogio()).visitasHoje); },
    relogio,
  );
  return { frase, aberturas };
}

// [rótulo, semeado em, relógios lidos em ordem: antes da regravação, na renderização, no fim da abertura, ...]
const CASOS_2247: [string, string, string[], number][] = [
  ["semente 23h59, painel 00h00 (o caso que ainda falhava)", "2026-12-10T02:59:00Z", ["2026-12-10T03:00:00Z", "2026-12-10T03:00:01Z", "2026-12-10T03:00:02Z"], 1],
  ["semente 23h59, painel 00h05", "2026-12-10T02:59:00Z", ["2026-12-10T03:05:00Z", "2026-12-10T03:05:01Z", "2026-12-10T03:05:02Z"], 1],
  ["semente 23h50, painel 01h59", "2026-12-10T02:50:00Z", ["2026-12-10T04:59:00Z", "2026-12-10T04:59:01Z", "2026-12-10T04:59:02Z"], 1],
  ["meia-noite DURANTE a abertura: regrava e abre de novo", "2026-12-10T02:58:00Z", ["2026-12-10T02:59:59Z", "2026-12-10T03:00:00Z", "2026-12-10T03:00:01Z", "2026-12-10T03:00:02Z", "2026-12-10T03:00:03Z", "2026-12-10T03:00:04Z"], 2],
  ["semente 11h00, painel 11h03", "2026-12-10T14:00:00Z", ["2026-12-10T14:03:00Z", "2026-12-10T14:03:01Z", "2026-12-10T14:03:02Z"], 1],
];
for (const [rotulo, semeado, relogios, aberturas] of CASOS_2247) {
  test(`painel com a visita regravada — ${rotulo}: "Você tem 1 visita hoje"`, async () => {
    const r = await painelAberto(semeado, relogios);
    assert.match(r.frase, MOCKUP);
    assert.equal(r.aberturas, aberturas);
  });
}

test("comVisitaDeHoje desiste (erro) se a meia-noite passar nas duas aberturas — nunca devolve um painel de outro dia", async () => {
  const dias = ["2026-12-10T02:59:59Z", "2026-12-10T03:00:01Z", "2026-12-11T02:59:59Z", "2026-12-11T03:00:01Z"].map((x) => new Date(x));
  await assert.rejects(comVisitaDeHoje(async () => {}, async () => {}, () => dias.shift()!), /meia-noite/);
});
