/*
  E1261 PR 3 — a leitura da disputa para a tela, EXECUTADA (ESPEC-E1261 v21, 6; lote 28, textos 2, 6 e 7; ORDEM-DUET 1436,
  fugas T1 a T4). Corre disputasDosContratos no arnês e1248-harness, com a chave e o dia do corte, sobre o banco falso.
   - T1: o piso da tela não conta os descontos retirados.
   - T2: o "falta devolver" desconta o já devolvido e confirmado.
   - T3: a disputa de um contrato de outra pessoa não aparece.
   - T4: a disputa com a caução já devolvida não aparece.
  Roda: node --test src/lib/data/e1261-disputa-dados.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const { disputasDosContratos } = (await import("./disputa-dados.ts")) as unknown as {
  disputasDosContratos: (ids: string[], papel: "dono" | "morador") => Promise<Record<string, { piso: number; falta: number | null; devolvido: number; estado: string }>>;
};

type Linha = Record<string, unknown>;
const g = globalThis as unknown as Record<string, unknown>;
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const OUTRO_DONO = "e0e0e0e0-0000-4000-8000-000000000003";
const OUTRO_MORADOR = "f0f0f0f0-0000-4000-8000-000000000004";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const C2 = "c0c0c0c0-0000-4000-8000-0000000000c2";
const ENVIO = new Date(Date.now() - 10 * 86_400_000).toISOString();

let db: ReturnType<typeof criarBanco>;
const como = (uid: string) => {
  g.__e1248Sessao = { auth: { getUser: async () => ({ data: { user: { id: uid } } }) } };
  g.__e1248EhEquipe = false;
};
const contrato = (id: string, dono: string, morador: string): Linha => ({ id, status: "concluido", tenant_id: morador, property_id: "im-" + id, garantia: "caucao", encerrado_em: null, properties: { owner_id: dono, title: "Apto" }, contrato_blocos: [{ inicio: "2026-09-01", fim: "2026-11-15", status: "encerrado" }] });
const prazo = (id: string, extra: Linha = {}): Linha => ({ contrato_id: id, saida_em: "2026-11-15", parecer_em: ENVIO, respostas_em: ENVIO, devolvida_em: null, disputa_fim_em: null, disputa_saida: null, disputa_valor: null, disputa_registrado_papel: null, disputa_documento_path: null, disputa_movimento_em: null, ...extra });
const item = (id: string, contratoId: string, valor: number, status: string): Linha => ({ id, contrato_id: contratoId, valor, status, categoria: "dano", comodo: "Sala" });
/** As duas disputas: C (do DONO e do MORADOR) e C2 (de outras pessoas). Caução de R$ 1.000 cada; d1 contestado, d2 aceito. */
function semear(o: { prazoC?: Linha; itensC?: Linha[]; acertos?: Linha[] } = {}) {
  db = criarBanco({
    contratos: [contrato(C, DONO, MORADOR), contrato(C2, OUTRO_DONO, OUTRO_MORADOR)],
    pagamentos_bloco: [C, C2].map((id) => ({ contrato_id: id, tipo: "caucao", valor: 1000, confirmado_pelo_inquilino: true, anulado_em: null })),
    caucao_prazos: [prazo(C, o.prazoC), prazo(C2)],
    caucao_desconto_itens: [...(o.itensC ?? [item("d1", C, 300, "contestado"), item("d2", C, 200, "aceito")]), item("x1", C2, 300, "contestado")],
    caucao_acertos: o.acertos ?? [],
    caucao_propostas_acordo: [],
    caucao_disputa_arquivamentos: [],
    caucao_dossies: [],
    conferencias: [{ id: "ce", contrato_id: C, tipo: "entrada", aviso_foto_em: "2026-09-01T12:00:00.000Z" }],
    avisos: [],
    profiles: [],
  });
  g.__e1248Admin = db.admin;
  g.__e1248Observador = null;
  como(DONO);
}
beforeEach(() => {
  process.env.CAUCAO_PRAZOS_CORTE = "2026-01-01";
  semear();
});

test("T1: o piso da tela não conta o desconto retirado — 1000 − 300 − 200, sem os 250 retirados", async () => {
  semear({ itensC: [item("d1", C, 300, "contestado"), item("d2", C, 200, "aceito"), item("d3", C, 250, "retirado")] });
  const v = (await disputasDosContratos([C], "dono"))[C];
  assert.ok(v, "a disputa aparece");
  assert.equal(v.piso, 500);
});

test("T2: depois do acordo de R$ 900 com R$ 700 devolvidos e confirmados, falta devolver R$ 200", async () => {
  semear({
    prazoC: { disputa_fim_em: ENVIO, disputa_saida: "acordo", disputa_valor: 900, disputa_registrado_papel: "morador" },
    acertos: [{ id: "a1", contrato_id: C, status: "desconto_confirmado", valor_devolvido: 700 }],
  });
  const v = (await disputasDosContratos([C], "dono"))[C];
  assert.ok(v, "a disputa encerrada aparece até a caução ficar devolvida");
  assert.deepEqual({ estado: v.estado, devolvido: v.devolvido, falta: v.falta }, { estado: "acordo", devolvido: 700, falta: 200 });
});

test("T3: a disputa de um contrato de outra pessoa não aparece — nem ao dono, nem ao morador", async () => {
  const doDono = await disputasDosContratos([C, C2], "dono");
  assert.deepEqual(Object.keys(doDono), [C]);
  como(MORADOR);
  assert.deepEqual(Object.keys(await disputasDosContratos([C, C2], "morador")), [C]);
  como(MORADOR);
  assert.deepEqual(Object.keys(await disputasDosContratos([C], "dono")), [], "o morador não lê como dono");
});

test("T4: com a caução já devolvida, a disputa não aparece", async () => {
  semear({ prazoC: { disputa_fim_em: ENVIO, disputa_saida: "acordo", disputa_valor: 700, disputa_registrado_papel: "morador", devolvida_em: ENVIO } });
  assert.deepEqual(await disputasDosContratos([C], "dono"), {});
});
