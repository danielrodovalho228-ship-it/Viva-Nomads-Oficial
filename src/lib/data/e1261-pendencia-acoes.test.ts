/*
  E1261 PR 4 — peças 6 e 7, EXECUTADAS na rotina diária (PRONTIDAO-E1261-PR4-v4, 3.4 e 3.5; casos F10, F11, F40, D18 e D19).
  O arnês e1248-harness, com a chave e o dia do corte; a saída há 60 dias, o envio com contestação três dias depois dela.
   - F10: com a disputa arquivada, o relógio para; o dia 30 empurrado passa e a pendência nasce pela parte indiscutível,
     com o aviso do atraso.
   - F40: com a disputa retomada, o relógio volta a correr: a pendência não nasce.
   - F11 e D17: a parte indiscutível devolvida e confirmada — a marca limpa-se.
   - D18 e D19: depois do acordo, a pendência renasce pelo que falta, e a rotina não salta a avaliação por a devolução
     mais recente estar confirmada.
  Roda: node --test src/lib/data/e1261-pendencia-acoes.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const { rodarCaucaoPrazos } = (await import("../caucao/prazos-servidor.ts")) as unknown as { rodarCaucaoPrazos: (admin: unknown, agora: Date) => Promise<unknown> };

type Linha = Record<string, unknown>;
type Envio = { event: string; userId?: string };
const g = globalThis as unknown as Record<string, unknown> & { __e1248Envios: Envio[] };
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const DIA = 86_400_000;
const FOTO = `${DONO}/1764000000000-sala.jpg`;
const COMP = `${DONO}/7c9e6679-7425-40de-944b-e07fc1f90ae7.pdf`;
/** O dia `n` depois da saída, ao meio-dia de Brasília. A saída foi há 60 dias. */
const S = Date.now() - 60 * DIA;
const dia = (n: number) => new Date(S + n * DIA).toISOString();
const diaISO = (n: number) => dia(n).slice(0, 10);

let db: ReturnType<typeof criarBanco>;
const item = (id: string, valor: number, status: string): Linha => ({
  id, contrato_id: C, categoria: "dano", comodo: "Sala", descricao: "x", valor, status, foto_entrada_path: FOTO, foto_saida_path: FOTO, comprovante_path: COMP,
  contestacao_texto: status === "contestado" ? "Já estava rasgado." : null, contestado_em: status === "contestado" ? dia(3) : null, retirado_em: null, status_antes_retirada: null,
});
const acerto = (id: string, valor: number, quando: number): Linha => ({ id, contrato_id: C, tipo: "desconto", caucao_total: 1000, valor_devolvido: valor, status: "desconto_confirmado", created_at: dia(quando), confirmado_em: dia(quando), contestado_em: null, central_decisao: null, central_decidido_em: null });
/** A caução de R$ 1.000; d1 (R$ 300) contestado e d2 (R$ 200) aceito: a parte indiscutível é R$ 500. */
function semear(o: { arquivamentos?: Linha[]; acertos?: Linha[]; linha?: Linha } = {}) {
  db = criarBanco({
    contratos: [{ id: C, status: "concluido", tenant_id: MORADOR, property_id: "im1", garantia: "caucao", encerrado_em: null, properties: { owner_id: DONO, title: "Apto Centro" }, contrato_blocos: [{ inicio: "2026-06-01", fim: diaISO(0), status: "encerrado" }] }],
    pagamentos_bloco: [{ contrato_id: C, tipo: "caucao", valor: 1000, confirmado_pelo_inquilino: true, anulado_em: null }],
    conferencias: [{ id: "ce", contrato_id: C, tipo: "entrada", aviso_foto_em: "2026-06-01T12:00:00.000Z", fechada_em: "2026-06-03T10:00:00.000Z", prazo_em: null }],
    conferencia_itens: [],
    contratos_checkin: [],
    caucao_prazos: [{ contrato_id: C, saida_em: diaISO(0), parecer_em: dia(1), liberacao_integral_em: null, liberacao_motivo: null, avisou_liberacao_em: null, devolvida_em: null, pendencia_em: null, aviso_saida_em: dia(0), lembrete_parecer_em: null, aviso_parecer_em: dia(1), respostas_em: dia(3), lembrete_resposta_em: null, aviso_fim_janela_em: dia(6), disputa_fim_em: null, disputa_saida: null, disputa_valor: null, disputa_registrado_papel: null, disputa_movimento_em: null, aviso_arquivamento_em: null, ...(o.linha ?? {}) }],
    caucao_desconto_itens: [item("d1", 300, "contestado"), item("d2", 200, "aceito")],
    caucao_acertos: o.acertos ?? [],
    caucao_propostas_acordo: [],
    caucao_disputa_arquivamentos: o.arquivamentos ?? [],
    avisos: [],
    profiles: [
      { id: DONO, email: "dono@teste.invalid", full_name: "Dono", is_teste: false },
      { id: MORADOR, email: "morador@teste.invalid", full_name: "Morador", is_teste: false },
    ],
  });
  g.__e1248Admin = db.admin;
  g.__e1248Observador = null;
  g.__e1248Envios = [];
  g.__e1248Termos = [];
  g.__e1248FalhaNotify = false;
  g.__e1248SoSino = false;
  g.__e1248FalhaNotifyPara = [];
}
beforeEach(() => {
  process.env.CAUCAO_PRAZOS_CORTE = "2026-01-01";
});
const linha = () => db.banco.caucao_prazos.find((l) => l.contrato_id === C)!;
const atrasos = () => g.__e1248Envios.filter((e) => e.event === "caucao_devolucao_atrasada");
const arquivada = (em: number, retomada: number | null = null): Linha => ({ id: "ar1", contrato_id: C, arquivada_em: dia(em), avisado_em: dia(em), retomada_em: retomada == null ? null : dia(retomada), retomada_papel: retomada == null ? null : "dono" });

test("com a disputa aberta, o relógio corre até hoje: o dia 30 empurrado não passa, e a pendência não nasce", async () => {
  semear();
  await rodarCaucaoPrazos(db.admin, new Date());
  assert.equal(linha().pendencia_em, null);
});

test("F10: com a disputa arquivada no dia 5, o relógio para; o dia 30 empurrado (32) passa e a pendência nasce pela parte indiscutível, com o aviso do atraso", async () => {
  semear({ arquivamentos: [arquivada(5)] });
  await rodarCaucaoPrazos(db.admin, new Date());
  assert.ok(linha().pendencia_em, "a pendência nasce");
  assert.ok(atrasos().length >= 1, "o aviso do atraso sai");
});

test("F40: arquivada no dia 5 e retomada no dia 20, o relógio volta a correr até hoje: a pendência não nasce", async () => {
  semear({ arquivamentos: [arquivada(5, 20)] });
  await rodarCaucaoPrazos(db.admin, new Date());
  assert.equal(linha().pendencia_em, null);
});

test("F11 e D17: a parte indiscutível (R$ 500) devolvida e confirmada — a marca limpa-se, e nenhum aviso novo sai", async () => {
  semear({ arquivamentos: [arquivada(5)], linha: { pendencia_em: dia(40) }, acertos: [acerto("a1", 500, 45)] });
  await rodarCaucaoPrazos(db.admin, new Date());
  assert.equal(linha().pendencia_em, null, "a marca limpa-se com o devido a zero");
  assert.equal(linha().devolvida_em, null, "a caução não fecha: o resto depende da disputa");
  assert.equal(atrasos().length, 0);
});

test("D18 e D19: depois do acordo de R$ 900, com R$ 500 devolvidos e confirmados, a pendência renasce pelo que falta (R$ 400) — a rotina não salta a avaliação", async () => {
  semear({ arquivamentos: [arquivada(5, 10)], linha: { disputa_fim_em: dia(10), disputa_saida: "acordo", disputa_valor: 900, disputa_registrado_papel: "morador" }, acertos: [acerto("a1", 500, 45)] });
  await rodarCaucaoPrazos(db.admin, new Date());
  assert.ok(linha().pendencia_em, "a pendência renasce pelo que falta");
  assert.ok(atrasos().length >= 1, "e o aviso do atraso sai de novo");
  assert.equal(linha().devolvida_em, null);
});
