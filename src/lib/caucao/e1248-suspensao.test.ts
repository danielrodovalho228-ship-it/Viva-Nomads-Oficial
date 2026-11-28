/*
  E1248 PR 2 — a suspensão do prazo do dono e a regra da pendência (ESPEC-E1248 v13, secções 2.5, 3.5, 5.3 e 9-B;
  ORDENS-DUET 1357 e 1375). Regras PURAS:
   - a suspensão conta em DIAS DE CALENDÁRIO DE BRASÍLIA entre a contestação e a decisão da Central; com mais de uma
     disputa no mesmo contrato, os dias somam-se (decisão 3 da ORDEM-1357);
   - o dia 30 da devolução é empurrado pelos dias suspensos (P5: contestada no dia 20, "não vale" no dia 40 → dia 50);
   - a pendência pelo acerto mais recente: nenhum ou "não vale" → pode nascer; à espera do morador ou disputa aberta →
     não nasce; confirmado (das três maneiras) → a rotina repara a linha (P11), sem pendência.
  Casos P3, P4, P5, P11, T3, M36 e M37.
  Roda: node --test src/lib/caucao/e1248-suspensao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { estadoDosPrazos } from "./prazos.ts";

const m = (await import("./prazos.ts")) as unknown as Record<string, unknown>;
const f = <T>(nome: string) => {
  assert.equal(typeof m[nome], "function", `${nome} existe`);
  return m[nome] as T;
};
type Disputa = { contestadoEm: string | null; decididoEm: string | null };
const dias = (d: Disputa[]) => f<(d: Disputa[]) => number>("diasDeSuspensao")(d);
type Acerto = { status: string; contestado_em?: string | null; central_decisao?: string | null; confirmado_em?: string | null };
const pela = (a: Acerto | null) => f<(a: Acerto | null) => string>("pendenciaPeloAcerto")(a);

// A saída a 01/11; o dia 30 é 01/12 (tetoExternoDevolucao).
const SAIDA = "2026-11-01";

test("P5 e M36. contestada no dia 20, \"não vale\" no dia 40: a suspensão é de 20 dias e o dia 30 passa a ser o dia 50", () => {
  // Dia 20 da saída: 21/11; dia 40: 11/12 (contados em dias de calendário de Brasília).
  const s = dias([{ contestadoEm: "2026-11-21T15:00:00.000Z", decididoEm: "2026-12-11T15:00:00.000Z" }]);
  assert.equal(s, 20);
  const semSuspensao = estadoDosPrazos({ saida: SAIDA, parecerEm: null, descontos: [], devolvidaEm: null, hoje: "2026-12-02" });
  assert.equal(semSuspensao.pendenciaDevolucao, true, "sem suspensão, o dia 31 já é pendência");
  const fatos = (hoje: string) => ({ saida: SAIDA, parecerEm: null, descontos: [], devolvidaEm: null, hoje, suspensaoDias: s });
  assert.equal(estadoDosPrazos(fatos("2026-12-21")).devolverAte, "2026-12-21", "o dia 30 empurrado 20 dias");
  assert.equal(estadoDosPrazos(fatos("2026-12-21")).pendenciaDevolucao, false, "no próprio dia 50, ainda não");
  assert.equal(estadoDosPrazos(fatos("2026-12-22")).pendenciaDevolucao, true, "depois do dia 50, nasce");
});

test("a suspensão conta em dias de calendário de BRASÍLIA (não em horas, nem em UTC)", () => {
  // 21/11 23:30 BRT (22/11 02:30Z) → 22/11 00:30 BRT (03:30Z): uma hora, mas dias diferentes em Brasília → 1 dia.
  assert.equal(dias([{ contestadoEm: "2026-11-22T02:30:00.000Z", decididoEm: "2026-11-22T03:30:00.000Z" }]), 1);
  // No mesmo dia de Brasília: 0 dias (mesmo com quase 24 horas).
  assert.equal(dias([{ contestadoEm: "2026-11-21T03:01:00.000Z", decididoEm: "2026-11-22T02:59:00.000Z" }]), 0);
});

test("duas disputas no mesmo contrato: os dias somam-se", () => {
  assert.equal(
    dias([
      { contestadoEm: "2026-11-05T15:00:00.000Z", decididoEm: "2026-11-10T15:00:00.000Z" },
      { contestadoEm: "2026-11-20T15:00:00.000Z", decididoEm: "2026-11-23T15:00:00.000Z" },
    ]),
    8,
  );
});

test("M37 e 9-B. a disputa sem decisão, ou contestada antes da 0371 (sem a hora), não entra na soma", () => {
  assert.equal(dias([{ contestadoEm: "2026-11-05T15:00:00.000Z", decididoEm: null }]), 0, "aberta: a pendência é que não nasce");
  assert.equal(dias([{ contestadoEm: null, decididoEm: null }]), 0, "anterior à 0371");
  assert.equal(dias([]), 0);
});

test("sem suspensão, o resultado é o de sempre (a trava do e637 continua a valer)", () => {
  const sem = estadoDosPrazos({ saida: SAIDA, parecerEm: null, descontos: [], devolvidaEm: null, hoje: "2026-12-02" });
  const zero = estadoDosPrazos({ saida: SAIDA, parecerEm: null, descontos: [], devolvidaEm: null, hoje: "2026-12-02", suspensaoDias: 0 } as never);
  assert.deepEqual(zero, sem);
});

test("P3, P4 e T3. a pendência pelo acerto mais recente: à espera do morador e com a disputa aberta, não nasce", () => {
  assert.equal(pela(null), "pode_nascer", "nenhum acerto");
  assert.equal(pela({ status: "aguardando_confirmacao" }), "nao_nasce", "P3: à espera do morador");
  assert.equal(pela({ status: "desconto_contestado", contestado_em: "2026-11-21T15:00:00.000Z", central_decisao: null }), "nao_nasce", "P4 e T3: disputa aberta");
});

test("M36. a Central decidiu \"não vale\": a pendência segue a regra de sempre; o contestado antes da 0371 também", () => {
  assert.equal(pela({ status: "desconto_contestado", contestado_em: "2026-11-21T15:00:00.000Z", central_decisao: "nao_confirmada" }), "pode_nascer");
  assert.equal(pela({ status: "desconto_contestado", contestado_em: null, central_decisao: null }), "pode_nascer", "sem a hora, não é disputa aberta");
});

test("P11. o acerto confirmado (das três maneiras): a rotina repara a linha, sem pendência", () => {
  for (const status of ["devolvida_integral", "desconto_confirmado"]) assert.equal(pela({ status, confirmado_em: "2026-11-21T15:00:00.000Z" }), "reparar", status);
});

// ——— ORDEM-DUET 1379 (coordenador, lote 23): o regime antigo NÃO entra no silêncio do dia 7 ———
const regimeAntigo = (marca: string | null | undefined) => f<(m: string | null | undefined) => boolean>("contratoDoRegimeAntigo")(marca);

test("1379. o contrato sem a marca do aviso da foto é do regime antigo; com a marca, não", () => {
  assert.equal(regimeAntigo(undefined), true, "a marca ainda não existe (E1261): todo contrato de hoje é do regime antigo");
  assert.equal(regimeAntigo(null), true);
  assert.equal(regimeAntigo("2026-12-01T10:00:00.000Z"), false);
});

test("1379. o regime antigo passa pelo dia 7 sem liberação e sem aviso, e no dia 31 entra na pendência (sem passar pela liberação integral)", () => {
  const fatos = (hoje: string) => ({ saida: SAIDA, parecerEm: null, descontos: [], devolvidaEm: null, hoje, regimeAntigo: true }) as never;
  const dia8 = estadoDosPrazos(fatos("2026-11-09"));
  assert.notEqual(dia8.chave, "liberacao_integral");
  assert.equal(dia8.motivo, null);
  assert.equal(dia8.avisarOsDois, false, "nenhum aviso");
  assert.equal(dia8.devolucaoDevida, false, "o silêncio não vale contra quem não teve a quem responder");
  assert.equal(dia8.pendenciaDevolucao, false);
  assert.equal(estadoDosPrazos(fatos("2026-12-01")).pendenciaDevolucao, false, "o dia 30 ainda não");
  const dia31 = estadoDosPrazos(fatos("2026-12-02"));
  assert.equal(dia31.pendenciaDevolucao, true, "o teto dos 30 dias continua a valer");
  assert.notEqual(dia31.chave, "liberacao_integral");
  assert.equal(dia31.avisarOsDois, false);
});

test("1379. o regime novo (com a marca) segue o silêncio do dia 7 de sempre", () => {
  const e = estadoDosPrazos({ saida: SAIDA, parecerEm: null, descontos: [], devolvidaEm: null, hoje: "2026-11-09", regimeAntigo: false } as never);
  assert.equal(e.chave, "liberacao_integral");
  assert.equal(e.avisarOsDois, true);
});

test("R6 (ORDEM-1382). o regime antigo com o parecer DADO, sem desconto: liberação integral e o aviso aos dois (a 1379 só suspende o silêncio)", () => {
  const e = estadoDosPrazos({ saida: SAIDA, parecerEm: "2026-11-05", descontos: [], devolvidaEm: null, hoje: "2026-11-09", regimeAntigo: true } as never);
  assert.equal(e.chave, "liberacao_integral");
  assert.equal(e.motivo, "parecer_sem_desconto");
  assert.equal(e.avisarOsDois, true);
  assert.equal(e.devolucaoDevida, true);
});
