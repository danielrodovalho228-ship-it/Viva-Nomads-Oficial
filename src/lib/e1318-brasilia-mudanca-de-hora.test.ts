/* Roda: node --test src/lib/e1318-brasilia-mudanca-de-hora.test.ts
  E1318 — o ajudante do instante de Brasília nas transições de horário de verão (ORDEM-DUET-2000).

  O relógio do PROCESSO roda em America/New_York e em Europe/Lisbon (processos-filho com TZ próprio e o relógio
  parado no instante do caso), nas noites em que esses fusos mudam de hora em 2026:
    New York: 08/03 (02:00 → 03:00, 07:00 UTC) e 01/11 (02:00 → 01:00, 06:00 UTC)
    Lisboa:   29/03 (01:00 → 02:00, 01:00 UTC) e 25/10 (02:00 → 01:00, 01:00 UTC)
  e exige a data certa de Brasília (UTC−3, sem horário de verão desde 2019):
    B1 hojeEmBrasilia() pelo relógio do processo (sem argumento) e diaBRT/dataHoraBRT do instante;
    B2 instanteBRT(dia, "00:00") é a meia-noite de Brasília (03:00 UTC) do dia certo;
    B3 a aritmética de dias da disponibilidade (addDias/diasEntre) não perde nem repete o dia da mudança;
    B4 o mesmo caso com TZ=America/Sao_Paulo e UTC (controle) dá o mesmo resultado.
  ORDEM-DUET-2078 (fugitivos da mordida do 4419):
    D3  os mesmos B1–B4 também com o processo em +13 (Pacific/Tongatapu) e +14 (Pacific/Kiritimati);
    D5/D6 a virada ANTIGA de Brasília (04/11/2018, 00:00 → 01:00): 01h30 desse dia é 03h30 UTC — prende o 2.º passo do
        instanteBRT (só com o 1.º palpite saía 04h30);
    D11 diaDisponivel e estadoDiaCalendario com o processo fora de UTC: as bordas da janela não andam com o fuso.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

type Caso = { instante: string; hoje: string; hora: string };

/** Instantes nas noites de mudança, incluindo os dois lados da meia-noite de Brasília (03:00 UTC). */
const CASOS: Caso[] = [
  // New York, primavera: 08/03 07:00 UTC (02:00 EST vira 03:00 EDT)
  { instante: "2026-03-08T06:59:00Z", hoje: "2026-03-08", hora: "03:59" },
  { instante: "2026-03-08T07:00:00Z", hoje: "2026-03-08", hora: "04:00" },
  { instante: "2026-03-08T02:59:00Z", hoje: "2026-03-07", hora: "23:59" },
  { instante: "2026-03-08T03:00:00Z", hoje: "2026-03-08", hora: "00:00" },
  // New York, outono: 01/11 06:00 UTC (02:00 EDT volta a 01:00 EST)
  { instante: "2026-11-01T05:59:00Z", hoje: "2026-11-01", hora: "02:59" },
  { instante: "2026-11-01T06:00:00Z", hoje: "2026-11-01", hora: "03:00" },
  { instante: "2026-11-01T02:59:00Z", hoje: "2026-10-31", hora: "23:59" },
  { instante: "2026-11-02T02:59:00Z", hoje: "2026-11-01", hora: "23:59" },
  // Lisboa, primavera: 29/03 01:00 UTC (01:00 WET vira 02:00 WEST)
  { instante: "2026-03-29T00:59:00Z", hoje: "2026-03-28", hora: "21:59" },
  { instante: "2026-03-29T01:00:00Z", hoje: "2026-03-28", hora: "22:00" },
  { instante: "2026-03-29T03:00:00Z", hoje: "2026-03-29", hora: "00:00" },
  // Lisboa, outono: 25/10 01:00 UTC (02:00 WEST volta a 01:00 WET)
  { instante: "2026-10-25T00:59:00Z", hoje: "2026-10-24", hora: "21:59" },
  { instante: "2026-10-25T01:00:00Z", hoje: "2026-10-24", hora: "22:00" },
  { instante: "2026-10-25T03:00:00Z", hoje: "2026-10-25", hora: "00:00" },
  { instante: "2026-10-26T02:59:00Z", hoje: "2026-10-25", hora: "23:59" },
];

/** Os dias das mudanças (e os vizinhos), para a soma de 1 dia e a contagem. */
const DIAS = ["2026-03-07", "2026-03-08", "2026-03-28", "2026-03-29", "2026-10-24", "2026-10-25", "2026-10-31", "2026-11-01"];
const MAIS_UM: Record<string, string> = {
  "2026-03-07": "2026-03-08", "2026-03-08": "2026-03-09", "2026-03-28": "2026-03-29", "2026-03-29": "2026-03-30",
  "2026-10-24": "2026-10-25", "2026-10-25": "2026-10-26", "2026-10-31": "2026-11-01", "2026-11-01": "2026-11-02",
};

/**
 * Processo-filho com o fuso `tz` e o relógio PARADO em cada instante (Date sem argumento e Date.now devolvem o caso).
 * Devolve, por caso: hojeEmBrasilia() | diaBRT | dataHoraBRT(tabela) | instanteBRT(hoje, "00:00"); e, por dia:
 * addDias(dia, 1) | diasEntre(dia, addDias(dia, 1)) | os dias de uma estadia que atravessa a mudança.
 */
function rodar(tz: string) {
  const codigo = `
    import * as B from "./src/lib/datas-brasilia.ts";
    import * as A from "./src/lib/availability.ts";
    const Real = Date;
    const casos = ${JSON.stringify(CASOS.map((c) => c.instante))};
    const out = { casos: [], dias: [] };
    for (const iso of casos) {
      const fixo = Real.parse(iso);
      globalThis.Date = class extends Real {
        constructor(...a) { if (a.length) super(...a); else super(fixo); }
        static now() { return fixo; }
      };
      const hoje = B.hojeEmBrasilia();
      out.casos.push([hoje, B.diaBRT(iso), B.dataHoraBRT(iso, { tabela: true }), B.instanteBRT(hoje, "00:00")?.toISOString()]);
      globalThis.Date = Real;
    }
    for (const d of ${JSON.stringify(DIAS)}) {
      const m = A.addDias(d, 1);
      out.dias.push([d, m, A.diasEntre(d, m), A.addDias(d, 30), A.diasEntre(d, A.addDias(d, 30))]);
    }
    console.log(JSON.stringify(out));
  `;
  const txt = execFileSync(process.execPath, ["--no-warnings", "--input-type=module", "-e", codigo], {
    env: { ...process.env, TZ: tz },
    encoding: "utf8",
    timeout: 30_000,
  });
  return JSON.parse(txt.trim()) as { casos: [string, string, string, string][]; dias: [string, string, number, string, number][] };
}

function mais30(d: string): string {
  const [a, m, dd] = d.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, dd + 30)).toISOString().slice(0, 10);
}

/** Fusos do processo: as duas mudanças de 2026, os extremos +13/+14 (D3) e os controles. */
const FUSOS = ["America/New_York", "Europe/Lisbon", "Pacific/Tongatapu", "Pacific/Kiritimati", "America/Sao_Paulo", "UTC"];

for (const tz of FUSOS) {
  test(`B1/B2/B3 com o relógio do processo em ${tz}, nas noites de mudança de hora`, () => {
    const r = rodar(tz);
    CASOS.forEach((c, i) => {
      const [hoje, dia, dataHora, meiaNoite] = r.casos[i];
      assert.equal(hoje, c.hoje, `B1 hojeEmBrasilia() em ${tz} às ${c.instante}`);
      assert.equal(dia, c.hoje, `B1 diaBRT em ${tz} às ${c.instante}`);
      const [a, m, d] = c.hoje.split("-");
      assert.equal(dataHora, `${d}/${m}/${a} ${c.hora} BRT`, `B1 dataHoraBRT em ${tz} às ${c.instante}`);
      assert.equal(meiaNoite, `${c.hoje}T03:00:00.000Z`, `B2 instanteBRT(${c.hoje}, "00:00") em ${tz}`);
    });
    for (const [d, m, n, d30, n30] of r.dias) {
      assert.equal(m, MAIS_UM[d], `B3 addDias(${d}, 1) em ${tz}`);
      assert.equal(n, 1, `B3 diasEntre(${d}, +1) em ${tz}`);
      assert.equal(d30, mais30(d), `B3 addDias(${d}, 30) em ${tz}`);
      assert.equal(n30, 30, `B3 diasEntre(${d}, +30) em ${tz}`);
    }
  });
}

test("B4 o resultado não depende do fuso do processo (New York e Lisboa = São Paulo = UTC)", () => {
  const ref = JSON.stringify(rodar("UTC"));
  for (const tz of FUSOS.filter((z) => z !== "UTC")) assert.equal(JSON.stringify(rodar(tz)), ref, tz);
});

test("B5 o horário de verão antigo de Brasília (início em 04/11/2018, 00:00 → 01:00): nunca −3 h fixas (E1115)", () => {
  // Com o horário de verão já em vigor (desde 03:00 UTC de 04/11/2018): 02:30 UTC de 05/11 = 00:30 BRST (UTC−2) de
  // 05/11; com −3 h fixas sairia 23:30 de 04/11. O meio-dia de Brasília de 05/11 é 14:00 UTC.
  for (const tz of ["America/New_York", "Europe/Lisbon"]) {
    const txt = execFileSync(
      process.execPath,
      ["--no-warnings", "--input-type=module", "-e", `import { hojeEmBrasilia, instanteBRT } from "./src/lib/datas-brasilia.ts"; console.log(hojeEmBrasilia(new Date("2018-11-05T02:30:00Z")) + "|" + instanteBRT("2018-11-05", "12:00").toISOString());`],
      { env: { ...process.env, TZ: tz }, encoding: "utf8", timeout: 30_000 },
    ).trim();
    assert.equal(txt, "2018-11-05|2018-11-05T14:00:00.000Z", tz);
  }
});

/** Corre `codigo` (módulo ES, imprime JSON) num processo-filho com o fuso `tz`. */
function noFuso<T>(tz: string, codigo: string): T {
  const txt = execFileSync(process.execPath, ["--no-warnings", "--input-type=module", "-e", codigo], {
    env: { ...process.env, TZ: tz },
    encoding: "utf8",
    timeout: 30_000,
  });
  return JSON.parse(txt.trim()) as T;
}

test("D5/D6 a virada antiga de Brasília (04/11/2018, 00:00 → 01:00): 01h30 é 03h30 UTC, em qualquer fuso do processo", () => {
  // Antes das 03:00 UTC de 04/11/2018 Brasília estava em UTC−3; dali em diante, em UTC−2 (BRST). 01:30 de 04/11 já é BRST:
  // 01:30 + 2 h = 03:30 UTC. Só com o 1.º palpite (o deslocamento de 01:30 UTC, ainda −3) sairia 04:30 UTC.
  for (const tz of FUSOS) {
    const r = noFuso<[string, string, string, string]>(
      tz,
      `import * as B from "./src/lib/datas-brasilia.ts";
       console.log(JSON.stringify([
         B.instanteBRT("2018-11-04", "01:30").toISOString(),
         B.instanteBRT("2018-11-04", "12:00").toISOString(),
         B.hojeEmBrasilia(new Date("2018-11-04T02:59:00Z")),
         B.hojeEmBrasilia(new Date("2018-11-04T03:30:00Z")),
       ]));`,
    );
    assert.equal(r[0], "2018-11-04T03:30:00.000Z", `D5 instanteBRT(04/11/2018, 01:30) em ${tz}`);
    assert.equal(r[1], "2018-11-04T14:00:00.000Z", `D6 instanteBRT(04/11/2018, 12:00) em ${tz}`);
    assert.equal(r[2], "2018-11-03", `D6 02:59 UTC ainda é 23:59 de 03/11 em Brasília (${tz})`);
    assert.equal(r[3], "2018-11-04", `D6 03:30 UTC já é 01:30 de 04/11 em Brasília (${tz})`);
  }
});

test("D6b o fim do horário de verão antigo (17/02/2019, 00:00 → 16/02 23:00): a hora repetida é a primeira, em qualquer fuso do processo", () => {
  // ORDEM-DUET-2103 (fugitivo D6 da Pista 3: trocar o 1.º palpite do deslocamento por +3 h fixas). Até 02:00 UTC de
  // 17/02/2019 Brasília estava em BRST (UTC−2); dali em diante, UTC−3. As 23:30 de 16/02 existem duas vezes (01:30 UTC
  // em BRST e 02:30 UTC já em BRT): vale a primeira. As 22:30 existem uma vez só, em BRST: 00:30 UTC.
  for (const tz of FUSOS) {
    const r = noFuso<[string, string]>(
      tz,
      `import * as B from "./src/lib/datas-brasilia.ts";
       console.log(JSON.stringify([
         B.instanteBRT("2019-02-16", "23:30").toISOString(),
         B.instanteBRT("2019-02-16", "22:30").toISOString(),
       ]));`,
    );
    assert.equal(r[0], "2019-02-17T01:30:00.000Z", `D6b instanteBRT(16/02/2019, 23:30) em ${tz}`);
    assert.equal(r[1], "2019-02-17T00:30:00.000Z", `D6b instanteBRT(16/02/2019, 22:30) em ${tz}`);
  }
});

test("D11 diaDisponivel e estadoDiaCalendario fora de UTC: as bordas da janela ficam no dia certo, em todos os fusos", () => {
  // Janela [08/03, 01/11] de 2026: as duas bordas caem nos dias de mudança de New York; também a de Lisboa no meio.
  const casos: [string, string, string | null, boolean][] = [
    ["2026-03-08", "2026-03-08", "2026-11-01", true], // borda de início, incluída
    ["2026-03-07", "2026-03-08", "2026-11-01", false], // véspera do início
    ["2026-11-01", "2026-03-08", "2026-11-01", true], // borda do fim, incluída
    ["2026-11-02", "2026-03-08", "2026-11-01", false], // dia seguinte ao fim
    ["2026-03-29", "2026-03-29", "2026-03-29", true], // janela de um dia (mudança de Lisboa)
    ["2026-03-30", "2026-03-29", "2026-03-29", false],
    ["2026-03-28", "2026-03-29", null, false], // janela aberta: antes do início
    ["2026-10-25", "2026-03-29", null, true], // janela aberta: depois
  ];
  for (const tz of FUSOS) {
    const r = noFuso<[boolean, string][]>(
      tz,
      `import * as A from "./src/lib/availability.ts";
       const casos = ${JSON.stringify(casos)};
       console.log(JSON.stringify(casos.map(([d, de, ate]) => [
         A.diaDisponivel(d, de, ate),
         A.estadoDiaCalendario(d, { fromISO: de, untilISO: ate, hojeISO: "2026-01-01" }),
       ])));`,
    );
    casos.forEach(([d, de, ate, esperado], i) => {
      assert.equal(r[i][0], esperado, `D11 diaDisponivel(${d}, ${de}, ${ate}) em ${tz}`);
      assert.equal(r[i][1], esperado ? "disponivel" : "indisponivel", `D11 estadoDiaCalendario(${d}) em ${tz}`);
    });
  }
});
