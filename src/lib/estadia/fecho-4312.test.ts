/*
  Fecho da Pista 3 sobre o PR 4312 (E1289 + acréscimo T; ORDEM-DUET 1679): a ação nova da Central, "Cancelar a cobrança
  da taxa" (cancelarTaxaPelaCentral), recusa a conta de QA pelas TRÊS marcas — qa_leitor, a porta de QA (qa_entradas) e
  qa_admin — com a frase de sempre (MSG_QA_SEM_ENCERRAR), e nada muda: nem a taxa, nem eventos, nem o registo de moderação.
  O teste do PR só provava a conta qa_leitor e só olhava para "ok: false": uma guarda que lesse só qa_leitor, ou que
  recusasse com outra frase, passava na suíte. A conta da equipe cancela (controlo positivo).
  Roda: node --test src/lib/estadia/fecho-4312.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { criarBanco } from "../testes/banco-falso.ts";

register(pathToFileURL("src/lib/estadia/e1275-harness/loader.mjs"));
const { MSG_QA_SEM_ENCERRAR } = (await import("../qa/observador-regras.ts")) as unknown as { MSG_QA_SEM_ENCERRAR: string };

const EQUIPE = "22222222-2222-4222-8222-222222222222";
const LEITOR = "99999999-9999-4999-8999-999999999991";
const PORTA = "99999999-9999-4999-8999-999999999992";
const QA_ADMIN = "99999999-9999-4999-8999-999999999993";
const DONO = "33333333-3333-4333-8333-333333333333";
const MORADOR = "44444444-4444-4444-8444-444444444444";
const IMOVEL = "66666666-6666-4666-8666-666666666666";
const C = "77777777-7777-4777-8777-777777777777";
const LEAD = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const PROPOSTA = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
type Linha = Record<string, unknown>;
type Res = { ok: boolean; erro?: string; valor?: unknown };

function montar(quem: string) {
  const perfil = (id: string, qa_admin: boolean, qa_leitor: boolean) => ({ id, is_teste: false, role: "admin", qa_admin, qa_leitor });
  const db = criarBanco({
    profiles: [
      perfil(EQUIPE, false, false),
      perfil(LEITOR, false, true),
      perfil(PORTA, false, false),
      perfil(QA_ADMIN, true, false),
      { id: DONO, is_teste: false, role: null, qa_admin: false, qa_leitor: false },
      { id: MORADOR, is_teste: false, role: null, qa_admin: false, qa_leitor: false },
    ],
    qa_entradas: [{ id: "e1", usuario_id: PORTA, criado_em: "2026-12-01T10:00:00.000Z" }],
    properties: [{ id: IMOVEL, title: "Apartamento no Centro", owner_id: DONO }],
    contratos: [
      {
        id: C, property_id: IMOVEL, tenant_id: MORADOR, lead_id: LEAD, proposta_id: PROPOSTA, status: "cancelado", cancelado_por: "admin",
        encerrado_em: null, assinado_proprietario_em: null, assinado_inquilino_em: null, properties: { owner_id: DONO, title: "Apartamento no Centro" },
        contrato_blocos: [{ inicio: "2026-12-10", fim: "2027-03-09" }],
      },
    ],
    cobrancas_fechamento: [{ id: "tx1", tipo: "comissao", status: "pendente", lead_id: LEAD, proposta_id: PROPOSTA }],
    contrato_eventos: [],
    contrato_encerramento_pedidos: [],
  });
  const g = globalThis as Record<string, unknown>;
  g.__e1275Admin = db.admin;
  g.__e1275Sessao = quem;
  g.__e1275Docs = [];
  g.__e1275Efeitos = [];
  g.__e1275Avisos = [];
  g.__e1275Log = [];
  return { b: db.banco as Record<string, Linha[]>, g };
}
const acao = async () => ((await import("../data/estadia-actions.ts")) as unknown as { cancelarTaxaPelaCentral: (id: string) => Promise<Res> }).cancelarTaxaPelaCentral;

for (const [rotulo, conta] of [
  ["só com qa_leitor", LEITOR],
  ["que entrou pela porta de QA", PORTA],
  ["qa_admin", QA_ADMIN],
] as const) {
  test(`F-QA — a conta QA (${rotulo}) não cancela a cobrança da taxa: a frase de sempre, e nada muda`, async () => {
    const { b, g } = montar(conta);
    const r = await (await acao())(C);
    assert.deepEqual(r, { ok: false, erro: MSG_QA_SEM_ENCERRAR });
    assert.equal(b.cobrancas_fechamento[0].status, "pendente");
    assert.deepEqual(b.contrato_eventos, []);
    assert.deepEqual(g.__e1275Log ?? [], []);
  });
}

test("F-QA — a conta da equipe cancela a cobrança pela mesma ação (controlo positivo)", async () => {
  const { b } = montar(EQUIPE);
  const r = await (await acao())(C);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(b.cobrancas_fechamento[0].status, "cancelado");
  assert.deepEqual(b.contrato_eventos.map((e) => e.tipo), ["taxa_cancelada"]);
});

// ORDEM-DUET-1684 (mordida do delta): a frase do painel lê-se SEM os comentários — guardá-la num comentário e trocar a
// frase do ecrã passava na trava do PR (que lia o ficheiro cru).
test("F-FRASE — o painel diz 'Pela regra da Viva, essa taxa não é cobrada.' no código, não num comentário", async () => {
  const { readFileSync } = await import("node:fs");
  const { fonteSemComentarios } = (await import("../fonte-sem-comentarios.ts")) as unknown as { fonteSemComentarios: (s: string) => string };
  const painel = fonteSemComentarios(readFileSync("src/app/(dashboard)/admin/contratos/[id]/cancelar-taxa.tsx", "utf8"));
  assert.ok(painel.includes("Pela regra da Viva, essa taxa não é cobrada."), "a frase do coordenador, à letra, fora de comentários");
  assert.ok(!painel.includes("não se cobra"), "a frase antiga saiu");
});
