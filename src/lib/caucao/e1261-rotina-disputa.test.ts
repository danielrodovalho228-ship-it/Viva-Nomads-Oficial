/*
  E1261 PR 3 — a suspensão pela disputa do desconto, na rotina diária (PRONTIDAO-E1261-PR3-v7, 3.6; I11 pelo lote 34;
  F17). A rotina junta a disputa do desconto (da primeira contestação, caucao_prazos.respostas_em, ao fim) à lista da
  diasDeSuspensao, com as devoluções contestadas do E1248. A I11: o dono retira o único item contestado, com outros
  aceitos a ficar — a disputa acaba nesse dia, e o dia 30 anda os dias que ela durou.
  Roda: node --test src/lib/caucao/e1261-rotina-disputa.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("../data/e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const { rodarCaucaoPrazos } = (await import("./prazos-servidor.ts")) as unknown as { rodarCaucaoPrazos: (admin: unknown, agora: Date) => Promise<{ liberacoes: number }> };
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const { rodarDevolucaoCaucao } = (await import("./devolucao-servidor.ts")) as unknown as { rodarDevolucaoCaucao: (admin: unknown, agora: Date) => Promise<unknown> };
const R = (await import("./resposta.ts")) as unknown as Record<string, unknown>;
const { TEMPLATES } = await import("../notifications/eventos-email.ts");
const { MATRIZ_NOTIFICACOES } = await import("../../config/matriz-notificacoes.ts");
const { TEMA_POR_EVENTO } = await import("../notifications/imagens-email.ts");
const { prioridadeDoAviso } = await import("../notifications/avisos.ts");
const { acaoDaFaixa } = await import("../notifications/sino.ts");
const { URL_DO_MORADOR, urlDoDono } = await import("./devolucao-maquina.ts");

type Linha = Record<string, unknown>;
type Envio = { event: string; userId?: string; textoAviso?: string | null; pushUrl?: string };
const g = globalThis as unknown as Record<string, unknown> & { __e1248Envios: Envio[] };
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const H = 3_600_000;
const AVISO = "2026-11-10T12:00:00.000Z";
const FIM = new Date(Date.parse(AVISO) + 120 * H);
const em = (horas: number) => new Date(Date.parse(AVISO) + horas * H);
const LEMBRETE = "caucao_resposta_lembrete";
const VALENDO = "caucao_descontos_valendo";
const DEVIDA = "caucao_devolucao_devida";
const FOTO = `${DONO}/1764000000000-sala.jpg`;
const COMP = `${DONO}/7c9e6679-7425-40de-944b-e07fc1f90ae7.pdf`;
const fn = <A>(n: string) => R[n] as (a: A) => string;

let db: ReturnType<typeof criarBanco>;
const item = (id: string, valor: number, extra: Linha = {}): Linha => ({
  id, contrato_id: C, categoria: "dano", comodo: "Sala", descricao: "x", valor, status: "proposto", foto_entrada_path: FOTO, foto_saida_path: FOTO, comprovante_path: COMP, retirado_em: null, status_antes_retirada: null, ...extra,
});
function semear(o: { itens?: Linha[]; linha?: Linha } = {}) {
  db = criarBanco({
    contratos: [{ id: C, status: "concluido", tenant_id: MORADOR, property_id: "im1", garantia: "caucao", encerrado_em: null, properties: { owner_id: DONO, title: "Apto Centro" }, contrato_blocos: [{ inicio: "2026-09-01", fim: "2026-11-08", status: "encerrado" }] }],
    pagamentos_bloco: [{ contrato_id: C, tipo: "caucao", valor: 3200, confirmado_pelo_inquilino: true, anulado_em: null }],
    caucao_prazos: [{ contrato_id: C, saida_em: "2026-11-08", parecer_em: AVISO, liberacao_integral_em: null, liberacao_motivo: null, avisou_liberacao_em: null, devolvida_em: null, pendencia_em: null, aviso_saida_em: AVISO, lembrete_parecer_em: null, aviso_parecer_em: AVISO, respostas_em: null, lembrete_resposta_em: null, aviso_fim_janela_em: null, ...(o.linha ?? {}) }],
    caucao_desconto_itens: o.itens ?? [item("d1", 300), item("d2", 200)],
    caucao_acertos: [],
    contratos_checkin: [],
    conferencias: [{ id: "ce", contrato_id: C, tipo: "entrada", aviso_foto_em: "2026-09-01T12:00:00.000Z", fechada_em: "2026-09-03T10:00:00.000Z", prazo_em: null }],
    conferencia_itens: [],
    avisos: [{ id: "a5", usuario_id: MORADOR, evento: "caucao_descontos_pedidos", ref_id: C, prioridade: "normal", titulo: "x", lido_em: null, resolvido_em: null, criado_em: AVISO }],
    profiles: [
      { id: DONO, email: "dono@teste.invalid", full_name: "Dono", is_teste: false },
      { id: MORADOR, email: "morador@teste.invalid", full_name: "Morador", is_teste: false },
    ],
  });
  g.__e1248Admin = db.admin;
  g.__e1248Envios = [];
  g.__e1248FalhaNotify = false;
  g.__e1248SoSino = false;
  g.__e1248FalhaNotifyPara = [];
  g.__e1248Observador = null;
}
beforeEach(() => {
  process.env.CAUCAO_PRAZOS_CORTE = "2026-01-01";
  semear();
});
const linha = () => db.banco.caucao_prazos.find((l) => l.contrato_id === C)!;
// A saída é 08/11; o dia 30 da devolução é 08/12. O morador envia em 14/11 (um aceito, um contestado); o dono retira o
// contestado em 24/11: a disputa durou 10 dias.
const ENVIO = "2026-11-14T12:00:00.000Z";
const RETIRADA = "2026-11-24T12:00:00.000Z";
const I11 = () =>
  semear({
    itens: [item("d1", 300, { status: "retirado", retirado_em: RETIRADA, status_antes_retirada: "contestado" }), item("d2", 200, { status: "aceito" })],
    linha: { respostas_em: ENVIO },
  });
const dia = (d: string) => new Date(`${d}T15:00:00.000Z`);

test("I11 na rotina: com a disputa de 10 dias, no dia 10/12 (passado o dia 30 sem suspensão) a pendência ainda não nasce", async () => {
  I11();
  await rodarCaucaoPrazos(db.admin, dia("2026-12-10"));
  assert.equal(linha().pendencia_em, null, "o dia 30 foi para 18/12");
});

test("I11 na rotina: passado o dia 30 empurrado (18/12), a pendência nasce", async () => {
  I11();
  await rodarCaucaoPrazos(db.admin, dia("2026-12-19"));
  assert.ok(linha().pendencia_em, "a pendência nasce no dia 19/12");
});

test("sem contestação (tudo aceito), nada se suspende: a pendência nasce passado o dia 30 de sempre", async () => {
  semear({ itens: [item("d1", 300, { status: "aceito" }), item("d2", 200, { status: "aceito" })], linha: { respostas_em: ENVIO } });
  await rodarCaucaoPrazos(db.admin, dia("2026-12-10"));
  assert.ok(linha().pendencia_em);
});

test("a retirada de um item que estava aceito não suspende nada (não houve disputa)", async () => {
  semear({ itens: [item("d1", 300, { status: "retirado", retirado_em: RETIRADA, status_antes_retirada: "aceito" }), item("d2", 200, { status: "aceito" })], linha: { respostas_em: ENVIO } });
  await rodarCaucaoPrazos(db.admin, dia("2026-12-10"));
  assert.ok(linha().pendencia_em);
});

test("F18 na rotina: a disputa do desconto e uma devolução contestada pelo E1248 somam-se", async () => {
  I11();
  // Uma devolução contestada e decidida pela Central, 5 dias (a Central disse "não vale": a pendência pode nascer).
  db.banco.caucao_acertos.push({ id: "ac1", contrato_id: C, status: "contestada", created_at: "2026-11-26T12:00:00.000Z", confirmado_em: null, contestado_em: "2026-11-27T12:00:00.000Z", central_decisao: "nao_vale", central_decidido_em: "2026-12-02T12:00:00.000Z" });
  await rodarCaucaoPrazos(db.admin, dia("2026-12-19"));
  assert.equal(linha().pendencia_em, null, "10 + 5 dias: o dia 30 foi para 23/12");
  await rodarCaucaoPrazos(db.admin, dia("2026-12-24"));
  assert.ok(linha().pendencia_em);
});
