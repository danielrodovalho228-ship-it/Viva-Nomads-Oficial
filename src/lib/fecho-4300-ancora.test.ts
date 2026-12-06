/*
  Fecho da Pista 3 (mordida do PR 4300, E1283, cabeça f85a9d0a2; ORDEM-DUET 1599 e 1600).
  A âncora ÚNICA, provada pelos caminhos reais: para o mesmo contrato, a tela (getContratoParaAssinar), a ação
  (pedirCodigoAssinatura) e a rotina (lerContratosPorAssinar) fecham no MESMO instante — aberta 1 min antes, fechada na
  âncora —, com e sem a hora das instruções, com e sem uma renovação não aceite. Antes, a ação e a tela só eram travadas
  por leitura do código (os mutantes "a ação usa o fim", "ignora a hora", "a tela só para o dono" sobreviviam).
  F-L1/F-L2: as linhas da Central lidas pela função real sobre o banco falso. F-E9: a rotina no vercel.json, de hora em
  hora. F-R2: o "?agora" só no laboratório.
  Roda: node --test src/lib/fecho-4300-ancora.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { criarBanco } from "./testes/banco-falso.ts";
register("./data/fecho-4300-harness/loader.mjs", import.meta.url);
const acoes = (await import("./data/contrato-assinar-actions.ts")) as typeof import("./data/contrato-assinar-actions.ts");
const servidor = (await import("./contrato/contrato-morto-servidor.ts")) as typeof import("./contrato/contrato-morto-servidor.ts");
const { MSG_ENTRADA_PASSOU_SEM_ASSINAR } = (await import("./contrato-assinar.ts")) as typeof import("./contrato-assinar.ts");
// Code 2 (declarado): os dublês tipados para o lint (como no 4298); as asserções não mudam.
type Bloco = { inicio: string; fim: string; status: string; numero_bloco: number };
type G = { __f4300Admin?: unknown; __f4300Sessao?: unknown };
type Admin = Parameters<typeof servidor.lerContratosPorAssinar>[0];
const C = "11111111-1111-4111-8111-111111111111", DONO = "22222222-2222-4222-8222-222222222222", MORA = "33333333-3333-4333-8333-333333333333";
function montar(blocos: Bloco[], hora: string | null) {
  const db = criarBanco({
    contratos: [{ id: C, tenant_id: MORA, status: "ativo", periodo: null, aluguel_mensal: 3200, prazo_total_dias: 60, qtd_ocupantes: 1, created_at: "2026-11-01T00:00:00Z", assinado_proprietario_em: null, assinado_inquilino_em: null, pets_regras_congeladas: null, property_id: "p1", lead_id: null, proposta_id: null, properties: { title: "Casa", address: "R", city: "SP", owner_id: DONO, pets_regras: null }, contrato_blocos: blocos, pagamentos_bloco: [] }],
    contratos_checkin: hora ? [{ contrato_id: C, horario: hora }] : [],
    profiles: [{ id: DONO, email: "d@x.test", full_name: "D" }, { id: MORA, email: "m@x.test", full_name: "M" }],
  });
  const g = globalThis as G;
  g.__f4300Admin = db.admin;
  g.__f4300Sessao = { ...db.admin, auth: { getUser: async () => ({ data: { user: { id: MORA, email: "m@x.test" } } }) } };
  return db;
}
async function em<T>(t: number, f: () => Promise<T>): Promise<T> {
  const Real = Date;
  class R extends Real { constructor(...a: [] | [string]) { if (a.length === 0) super(t); else super(...a); } static now() { return t; } }
  globalThis.Date = R as DateConstructor;
  try { return await f(); } finally { globalThis.Date = Real; }
}
for (const [nome, blocos] of Object.entries({
  "um bloco ativo": [{ inicio: "2026-12-10", fim: "2027-02-07", status: "ativo", numero_bloco: 1 }],
  // ORDEM-DUET 1600: o caso que só a fonte única da âncora passa — um bloco não aceite que começa ANTES do ativo (na
  // cabeça f85a9d0a2, a ação e a tela fechavam a 05/12 e a rotina a 10/12).
  "não aceite ANTES do ativo": [{ inicio: "2026-12-05", fim: "2027-02-02", status: "nao_aceito", numero_bloco: 1 }, { inicio: "2026-12-10", fim: "2027-02-07", status: "ativo", numero_bloco: 2 }],
  "bloco 1 + renovação não aceite": [{ inicio: "2026-12-10", fim: "2027-02-07", status: "ativo", numero_bloco: 1 }, { inicio: "2027-02-08", fim: "2027-04-08", status: "nao_aceito", numero_bloco: 2 }],
})) for (const hora of ["15:00", null]) test(`a mesma âncora na ação, na tela e na rotina — ${nome}, hora ${hora}`, async () => {
  montar(blocos, hora);
  const [rot] = await servidor.lerContratosPorAssinar((globalThis as G).__f4300Admin as Admin);
  const T = rot.ancora!.getTime();
  for (const [quando, fechada] of [[T - 60_000, false], [T, true]] as const) {
    montar(blocos, hora);
    const tela = await em(quando, () => acoes.getContratoParaAssinar(C));
    assert.equal(tela!.assinaturaFechada, fechada, `tela em ${new Date(quando).toISOString()}`);
    montar(blocos, hora);
    const acao = await em(quando, () => acoes.pedirCodigoAssinatura(C));
    assert.equal(acao.error === MSG_ENTRADA_PASSOU_SEM_ASSINAR, fechada, `ação em ${new Date(quando).toISOString()}: ${acao.error}`);
  }
});

const L = "44444444-4444-4444-8444-444444444444", P = "55555555-5555-4555-8555-555555555555";
function comDinheiro(extra: { assinado?: boolean; taxa?: { status: string; proposta_id: string | null }; pagamento?: boolean }) {
  const db = montar([{ inicio: "2026-12-10", fim: "2027-02-07", status: "ativo", numero_bloco: 1 }], "15:00");
  const c = db.banco.contratos[0];
  Object.assign(c, { lead_id: L, proposta_id: P });
  if (extra.assinado) Object.assign(c, { assinado_proprietario_em: "2026-12-01T10:00:00Z", assinado_inquilino_em: "2026-12-01T11:00:00Z" });
  db.banco.pagamentos_bloco = extra.pagamento ? [{ contrato_id: C, anulado_em: null }] : [];
  db.banco.caucao_acertos = [];
  db.banco.cobrancas_fechamento = extra.taxa ? [{ tipo: "comissao", lead_id: L, ...extra.taxa }] : [];
  return db;
}
const depoisDaAncora = Date.parse("2026-12-10T19:00:00Z");
test("F-L1: a linha 1 da Central só com contratos POR ASSINAR (um assinado com pagamento depois da entrada não entra)", async () => {
  const db = comDinheiro({ assinado: true, pagamento: true });
  assert.deepEqual(await servidor.lerNaoAssinadosComDinheiro(db.admin, new Date(depoisDaAncora)), []);
  const db2 = comDinheiro({ pagamento: true });
  assert.deepEqual((await servidor.lerNaoAssinadosComDinheiro(db2.admin, new Date(depoisDaAncora))).map((x) => x.motivo), ["pagamento"]);
});
test("F-L2: na linha 1, só a taxa PAGA desta proposta conta; a pendente e a paga de outra proposta não", async () => {
  for (const [taxa, esperado] of [[{ status: "pendente", proposta_id: P }, []], [{ status: "pago", proposta_id: "66666666-6666-4666-8666-666666666666" }, []], [{ status: "pago", proposta_id: P }, ["taxa"]]] as const) {
    const db = comDinheiro({ taxa });
    assert.deepEqual((await servidor.lerNaoAssinadosComDinheiro(db.admin, new Date(depoisDaAncora))).map((x) => x.motivo), esperado, JSON.stringify(taxa));
  }
});

import { readFileSync } from "node:fs";
const { fonteSemComentarios } = (await import("./fonte-sem-comentarios.ts")) as typeof import("./fonte-sem-comentarios.ts");
test("F-E9: a rotina nova no cron do produto (vercel.json lido como JSON), de hora em hora, ao minuto 35", () => {
  const crons = JSON.parse(readFileSync("vercel.json", "utf8")).crons as { path: string; schedule: string }[];
  assert.deepEqual(crons.filter((c) => c.path === "/api/cron/assinatura-entrada").map((c) => c.schedule), ["35 * * * *"]);
});
test("F-R2: o '?agora' da rota só existe no laboratório (dentro de integracoesSimuladas())", () => {
  const r = fonteSemComentarios(readFileSync("src/app/api/cron/assinatura-entrada/route.ts", "utf8"));
  assert.equal(r.split('searchParams.get("agora")').length - 1, 1);
  assert.match(r, /integracoesSimuladas\(\)\s*\?\s*new URL\(request\.url\)\.searchParams\.get\("agora"\)\s*:\s*null/);
});
