/*
  E1248 PR 2 — a rotina diária dos prazos da caução, com as três regras decididas, a data de corte e a pendência pelo
  acerto (ESPEC-E1248 v13, secções 3.3 a 3.5 e 9-B; ORDENS-DUET 1357, 1366 e 1375). Corre a ROTINA REAL
  (rodarCaucaoPrazos) no harness e1248-harness, sobre o banco falso fiel; só o envio é dublê.
   - sem caução recebida → fora (P6); seguro-fiança → fora (P8);
   - saída antecipada → o dia do encerramento (P7);
   - só entram os que saíram DEPOIS do dia do corte (T5); sem o dia do corte, nenhum (P10);
   - a pendência pelo acerto mais recente (P3, P4, T3, M36, M37) e com o dia 30 empurrado pelas suspensões (P5);
   - o acerto confirmado com a linha sem devolução: a rotina repara-a com a hora da confirmação, sem pendência (P11).
  Roda: node --test src/lib/caucao/e1248-rotina-dos-prazos.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("../data/e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const { rodarCaucaoPrazos } = (await import("./prazos-servidor.ts")) as unknown as {
  rodarCaucaoPrazos: (admin: unknown, agora: Date) => Promise<{ ativa: boolean; contratos: number; liberacoes: number; pendencias: number; reparadas?: number }>;
};
const { ASSUNTOS } = await import("../notifications/assuntos.ts");

type Linha = Record<string, unknown>;
const g = globalThis as unknown as Record<string, unknown> & { __e1248Envios: { subject?: string; userId?: string }[] };
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const CORTE = "2026-10-01";

let db: ReturnType<typeof criarBanco>;
const contrato = (extra: Linha = {}): Linha => ({
  id: C, status: "concluido", tenant_id: MORADOR, property_id: "im1", garantia: "caucao", encerrado_em: null,
  properties: { owner_id: DONO, title: "Apto Centro" }, contrato_blocos: [{ fim: "2026-11-01" }], ...extra,
});
beforeEach(() => {
  process.env.CAUCAO_PRAZOS_CORTE = CORTE;
  db = criarBanco({
    contratos: [contrato()],
    pagamentos_bloco: [{ contrato_id: C, tipo: "caucao", valor: 3200, confirmado_pelo_inquilino: true, anulado_em: null }],
    caucao_prazos: [],
    caucao_desconto_itens: [],
    caucao_acertos: [],
    avisos: [],
    profiles: [
      { id: DONO, email: "dono@teste.invalid", full_name: "Dono", is_teste: false },
      { id: MORADOR, email: "morador@teste.invalid", full_name: "Morador", is_teste: false },
    ],
  });
  g.__e1248Admin = db.admin;
  g.__e1248Envios = [];
  g.__e1248FalhaNotify = false;
  g.__e1248SoSino = false;
});

const linhas = () => db.banco.caucao_prazos;
const linha = () => linhas().find((l) => l.contrato_id === C);
const rodar = (dia: string) => rodarCaucaoPrazos(db.admin, new Date(`${dia}T15:00:00.000Z`));
const atrasos = () => g.__e1248Envios.filter((e) => e.subject === ASSUNTOS.caucaoDevolucaoAtraso);
/** A saída a 01/11: o dia 7 é 08/11 e o dia 30 é 01/12; o dia 31 (02/12) já é pendência. */
const acerto = (extra: Linha = {}) =>
  db.banco.caucao_acertos.push({
    id: globalThis.crypto.randomUUID(), contrato_id: C, tipo: "devolucao_integral", valor_devolvido: 3200, status: "aguardando_confirmacao", created_at: "2026-11-20T13:00:00.000Z",
    confirmado_em: null, confirmacao_via: null, contestado_em: null, central_decisao: null, central_decidido_em: null, ...extra,
  });

test("a regra de sempre continua: sem acerto, o dia 31 é pendência, com o aviso ao dono (uma vez)", async () => {
  await rodar("2026-11-05");
  assert.equal(linha()?.saida_em, "2026-11-01");
  const r = await rodar("2026-12-02");
  assert.equal(r.pendencias, 1);
  assert.ok(linha()?.pendencia_em);
  assert.equal(atrasos().length, 1);
  assert.equal((await rodar("2026-12-03")).pendencias, 0, "uma vez só");
});

test("P10. a chave ligada sem o dia do corte escrito: a rotina não trata contrato nenhum", async () => {
  linhas().push({ contrato_id: "c-velho", saida_em: "2026-11-01", devolvida_em: null, pendencia_em: null, parecer_em: null, liberacao_integral_em: null, avisou_liberacao_em: null });
  for (const v of [undefined, "", "amanhã", "2026-02-30"]) {
    if (v === undefined) delete process.env.CAUCAO_PRAZOS_CORTE;
    else process.env.CAUCAO_PRAZOS_CORTE = v;
    const r = await rodar("2026-12-10");
    assert.equal(r.contratos, 0, String(v));
    assert.equal(linhas().length, 1, `${v}: nenhuma linha nova`);
    assert.equal(linhas()[0].pendencia_em, null, `${v}: nenhuma pendência`);
    assert.equal(g.__e1248Envios.length, 0, `${v}: nenhum aviso`);
  }
});

test("T5. o contrato que saiu no dia do corte, ou antes, não ganha linha, nem aviso, nem pendência; o do dia seguinte entra", async () => {
  for (const fim of ["2026-10-01", "2026-09-15"]) {
    db.banco.contratos = [contrato({ contrato_blocos: [{ fim }] })];
    await rodar("2026-12-10");
    assert.equal(linhas().length, 0, fim);
  }
  // A linha que já existisse de antes do corte também fica de fora (nem aviso, nem pendência).
  linhas().push({ contrato_id: C, saida_em: "2026-09-15", devolvida_em: null, pendencia_em: null, parecer_em: null, liberacao_integral_em: null, avisou_liberacao_em: null });
  const r = await rodar("2026-12-10");
  assert.equal(r.contratos, 0);
  assert.equal(linha()?.pendencia_em ?? null, null);
  assert.equal(g.__e1248Envios.length, 0);
  db.banco.caucao_prazos = [];
  db.banco.contratos = [contrato({ contrato_blocos: [{ fim: "2026-10-02" }] })];
  await rodar("2026-12-10");
  assert.equal(linha()?.saida_em, "2026-10-02");
});

test("P6. sem caução recebida (não confirmada, anulada ou zero): não ganha linha", async () => {
  for (const pg of [
    [],
    [{ contrato_id: C, tipo: "caucao", valor: 3200, confirmado_pelo_inquilino: false, anulado_em: null }],
    [{ contrato_id: C, tipo: "caucao", valor: 3200, confirmado_pelo_inquilino: true, anulado_em: "2026-10-01T00:00:00.000Z" }],
    [{ contrato_id: C, tipo: "caucao", valor: 0, confirmado_pelo_inquilino: true, anulado_em: null }],
    [{ contrato_id: C, tipo: "aluguel", valor: 3200, confirmado_pelo_inquilino: true, anulado_em: null }],
  ]) {
    db.banco.pagamentos_bloco = pg;
    await rodar("2026-12-10");
    assert.equal(linhas().length, 0, JSON.stringify(pg));
  }
});

test("P8. o contrato com seguro-fiança: fora de tudo, como hoje", async () => {
  db.banco.contratos = [contrato({ garantia: "seguro_fianca" })];
  await rodar("2026-12-10");
  assert.equal(linhas().length, 0);
});

test("P7. o contrato encerrado antes do fim do último bloco: a linha nasce com o dia do encerramento; os 7 e os 30 dias contam dele", async () => {
  db.banco.contratos = [contrato({ encerrado_em: "2026-10-21T02:00:00.000Z", contrato_blocos: [{ fim: "2026-10-31" }, { fim: "2026-11-30" }] })];
  await rodar("2026-10-25");
  assert.equal(linha()?.saida_em, "2026-10-20", "02:00Z do dia 21 é dia 20 em Brasília");
  assert.equal((await rodar("2026-11-19")).pendencias, 0, "o dia 30 contado do encerramento");
  assert.equal((await rodar("2026-11-20")).pendencias, 1, "o dia 31 contado do encerramento");
});

test("a coluna do encerramento entra no FIM da lista que a rotina lê dos contratos (a trava da garantia única fica)", () => {
  const s = readFileSync(new URL("./prazos-servidor.ts", import.meta.url), "utf8");
  assert.match(s, /\.select\("id, tenant_id, property_id, garantia, properties\(owner_id, title\), contrato_blocos\(fim\), encerrado_em"\)/);
});

test("P3. o acerto registado, à espera do morador: a pendência não nasce", async () => {
  await rodar("2026-11-05");
  acerto();
  assert.equal((await rodar("2026-12-10")).pendencias, 0);
  assert.equal(linha()?.pendencia_em ?? null, null);
  assert.equal(atrasos().length, 0);
});

test("P4, T3 e M37. com a disputa aberta, a pendência não nasce, por mais dias que passem", async () => {
  await rodar("2026-11-05");
  acerto({ status: "desconto_contestado", contestado_em: "2026-11-21T15:00:00.000Z" });
  for (const dia of ["2026-12-02", "2026-12-30", "2027-02-01"]) assert.equal((await rodar(dia)).pendencias, 0, dia);
  assert.equal(linha()?.pendencia_em ?? null, null);
});

test("P5 e M36. contestada no dia 20, \"não vale\" no dia 40: o dia 30 passa a ser o dia 50", async () => {
  await rodar("2026-11-05");
  acerto({ status: "desconto_contestado", contestado_em: "2026-11-21T15:00:00.000Z", central_decisao: "nao_confirmada", central_decidido_em: "2026-12-11T15:00:00.000Z" });
  assert.equal((await rodar("2026-12-21")).pendencias, 0, "no próprio dia 50, ainda não");
  assert.equal((await rodar("2026-12-22")).pendencias, 1, "depois do dia 50, nasce");
});

test("a pendência segue o acerto MAIS RECENTE: um \"não vale\" antigo e um registo novo à espera → não nasce", async () => {
  await rodar("2026-11-05");
  acerto({ status: "desconto_contestado", created_at: "2026-11-10T13:00:00.000Z", contestado_em: "2026-11-11T15:00:00.000Z", central_decisao: "nao_confirmada", central_decidido_em: "2026-11-12T15:00:00.000Z" });
  acerto({ status: "aguardando_confirmacao", created_at: "2026-11-25T13:00:00.000Z" });
  assert.equal((await rodar("2026-12-20")).pendencias, 0);
});

test("o contestado antes da 0371 (sem a hora) não é disputa aberta: a pendência segue a regra de sempre", async () => {
  await rodar("2026-11-05");
  acerto({ status: "desconto_contestado", contestado_em: null });
  assert.equal((await rodar("2026-12-02")).pendencias, 1);
});

test("P11. acerto confirmado e a linha sem devolução, passado o dia 30: a rotina grava a devolução com a hora da confirmação; sem pendência", async () => {
  await rodar("2026-11-05");
  for (const status of ["devolvida_integral", "desconto_confirmado"]) {
    db.banco.caucao_acertos = [];
    linha()!.devolvida_em = null;
    g.__e1248Envios = [];
    acerto({ status, confirmado_em: "2026-11-22T18:00:00.000Z", confirmacao_via: "morador" });
    const r = await rodar("2026-12-10");
    assert.equal(linha()?.devolvida_em, "2026-11-22T18:00:00.000Z", status);
    assert.equal(linha()?.pendencia_em ?? null, null, status);
    assert.equal(r.pendencias, 0, status);
    assert.equal(r.reparadas, 1, status);
    assert.equal(atrasos().length, 0, status);
    assert.equal(g.__e1248Envios.length, 0, `${status}: nenhum aviso — nem o da liberação ("a devolução é devida agora") a quem já devolveu`);
    assert.equal(linha()?.liberacao_integral_em ?? null, null, `${status}: a linha reparada não ganha liberação`);
  }
  assert.equal((await rodar("2026-12-11")).contratos, 0, "a linha reparada sai da leitura da rotina");
});

test("P11. com a pendência já gravada (a escrita falhou depois da confirmação): a linha é reparada e a pendência fica como histórico", async () => {
  await rodar("2026-11-05");
  await rodar("2026-12-02");
  const pendencia = linha()?.pendencia_em;
  assert.ok(pendencia);
  acerto({ status: "devolvida_integral", confirmado_em: "2026-12-03T18:00:00.000Z" });
  await rodar("2026-12-04");
  assert.equal(linha()?.devolvida_em, "2026-12-03T18:00:00.000Z");
  assert.equal(linha()?.pendencia_em, pendencia);
});

test("a leitura dos acertos falhou: a pendência não nasce nesse dia (nada contra um dono que pode ter devolvido)", async () => {
  await rodar("2026-11-05");
  db.falhas.add("caucao_acertos:select");
  assert.equal((await rodar("2026-12-10")).pendencias, 0);
  db.falhas.delete("caucao_acertos:select");
  assert.equal((await rodar("2026-12-11")).pendencias, 1);
});

test("1379. o contrato do regime antigo passa pelo dia 7 sem liberação e sem aviso; no dia 31 entra na pendência, com o aviso de atraso", async () => {
  await rodar("2026-11-05");
  for (const dia of ["2026-11-09", "2026-11-20", "2026-12-01"]) {
    const r = await rodar(dia);
    assert.equal(r.liberacoes, 0, dia);
    assert.equal(r.pendencias, 0, dia);
  }
  assert.equal(linha()?.liberacao_integral_em ?? null, null, "a rotina não regista a liberação por silêncio");
  assert.equal(linha()?.avisou_liberacao_em ?? null, null);
  assert.equal(g.__e1248Envios.length, 0, "aviso nenhum até ao dia 30");
  const r = await rodar("2026-12-02");
  assert.equal(r.pendencias, 1, "o teto dos 30 dias continua a valer");
  assert.ok(linha()?.pendencia_em);
  assert.equal(atrasos().length, 1, "o aviso de atraso que já existe");
  assert.equal(g.__e1248Envios.length, 1, "e só esse");
  assert.equal(linha()?.liberacao_integral_em ?? null, null, "a pendência nasceu sem passar pela liberação integral");
});

test("R6 (ORDEM-1382). o regime antigo com o parecer sem desconto: a rotina regista a liberação integral e avisa os dois", async () => {
  await rodar("2026-11-05");
  linha()!.parecer_em = "2026-11-05T15:00:00.000Z";
  const r = await rodar("2026-11-06");
  assert.equal(r.liberacoes, 1);
  assert.equal(linha()?.liberacao_motivo, "parecer_sem_desconto");
  assert.ok(linha()?.avisou_liberacao_em);
  const lib = g.__e1248Envios.filter((e) => e.subject === ASSUNTOS.caucaoLiberacaoIntegral);
  assert.deepEqual(lib.map((e) => e.userId).sort(), [DONO, MORADOR].sort(), "o aviso aos dois");
});

test("P11b (ORDEM-1382). P11 com o parecer sem desconto: a linha é reparada e a rotina NÃO segue para a liberação nem para o aviso", async () => {
  await rodar("2026-11-05");
  linha()!.parecer_em = "2026-11-05T15:00:00.000Z";
  acerto({ status: "devolvida_integral", confirmado_em: "2026-11-05T18:00:00.000Z", confirmacao_via: "morador" });
  g.__e1248Envios = [];
  const r = await rodar("2026-11-06");
  assert.equal(linha()?.devolvida_em, "2026-11-05T18:00:00.000Z", "reparada com a hora da confirmação");
  assert.equal(r.reparadas, 1);
  assert.equal(r.liberacoes, 0, "sem liberação");
  assert.equal(linha()?.liberacao_integral_em ?? null, null);
  assert.equal(linha()?.avisou_liberacao_em ?? null, null);
  assert.equal(g.__e1248Envios.length, 0, "sem aviso");
  assert.equal(linha()?.pendencia_em ?? null, null, "sem pendência");
});
