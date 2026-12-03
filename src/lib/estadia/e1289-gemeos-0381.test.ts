/*
  E1289 (ESPEC-E1289-v3, trava X2): o gémeo falso é igual ao SQL. A tabela única CASOS_0381 (src/lib/testes/casos-0381.ts)
  corre aqui sobre os gémeos JS da 0381 no banco falso (encerrar_contrato com a guarda das assinaturas e
  cancelar_contrato_pela_equipe) — e a MESMA tabela corre na prova executada da 0381 (T1835, tests/e2e/fixtures/
  prova-0381.ts) sobre o Postgres de verdade. A saída esperada está escrita uma vez: um caso que dê uma coisa no SQL e
  outra no JS deixa uma das duas travas vermelha.
  Roda: node --test src/lib/estadia/e1289-gemeos-0381.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { criarBanco } from "../testes/banco-falso.ts";
import { CASOS_0381, MOTIVO_CANCELADO_PELA_EQUIPE, type Caso0381 } from "../testes/casos-0381.ts";

type Linha = Record<string, unknown>;
const AUTOR = "55555555-5555-4555-8555-000000000001";
const C = "77777777-7777-4777-8777-000000000001";
const OUTRO = "77777777-7777-4777-8777-000000000002";
const P = "bbbbbbbb-bbbb-4bbb-8bbb-000000000001";
const LEAD = "99999999-9999-4999-8999-000000000001";
const PROPOSTA = "99999999-9999-4999-8999-000000000002";

function montar(caso: Caso0381) {
  const agora = new Date().toISOString();
  const contratos: Linha[] = caso.semContrato
    ? []
    : [{
        id: C,
        status: caso.status ?? "ativo",
        lead_id: LEAD,
        proposta_id: PROPOSTA,
        cancelado_por: null,
        assinado_proprietario_em: caso.assinaturas === "duas" || caso.assinaturas === "so_dono" ? agora : null,
        assinado_inquilino_em: caso.assinaturas === "duas" || caso.assinaturas === "so_morador" ? agora : null,
      }];
  contratos.push({ id: OUTRO, status: "ativo", lead_id: null, proposta_id: null, cancelado_por: null, assinado_proprietario_em: null, assinado_inquilino_em: null });
  const d = caso.dinheiro;
  const pagamentos_bloco: Linha[] = d === "pagamento" ? [{ id: "pg1", contrato_id: C, anulado_em: null }] : d === "pagamento_anulado" ? [{ id: "pg1", contrato_id: C, anulado_em: agora }] : [];
  const caucao_acertos: Linha[] = d === "acerto" ? [{ id: "ac1", contrato_id: C }] : [];
  const taxa = (status: string, proposta: string): Linha[] => [{ id: "tx1", tipo: "comissao", status, lead_id: LEAD, proposta_id: proposta }];
  const cobrancas_fechamento: Linha[] =
    d === "taxa_paga" ? taxa("pago", PROPOSTA) : d === "taxa_pendente" ? taxa("pendente", PROPOSTA) : d === "taxa_vencida" ? taxa("vencido", PROPOSTA) : d === "taxa_paga_de_outra_proposta" ? taxa("pago", "outra") : [];
  const pedidos: Linha[] = [];
  const st = caso.pedido === "aberto_no_contrato" ? "aberto" : caso.pedido === "de_outro_contrato" ? "aberto" : caso.pedido;
  if (st) pedidos.push({ id: P, contrato_id: caso.pedido === "de_outro_contrato" ? OUTRO : C, status: st, resolvido_motivo: null, resolvido_em: null, atualizado_em: agora });
  const db = criarBanco({ contratos, pagamentos_bloco, caucao_acertos, cobrancas_fechamento, contrato_encerramento_pedidos: pedidos, contrato_eventos: [] });
  const passa = caso.pedido && caso.pedido !== "aberto_no_contrato" ? P : null;
  return { db, passa, ver: st ? P : null };
}

for (const caso of CASOS_0381) {
  test(`X2 (gémeo JS) — ${caso.nome}`, async () => {
    const { db, passa, ver } = montar(caso);
    const r =
      caso.funcao === "encerrar"
        ? await db.admin.rpc("encerrar_contrato", { p_contrato: C, p_pedido: passa })
        : await db.admin.rpc("cancelar_contrato_pela_equipe", { p_contrato: C, p_pedido: passa, p_autor: AUTOR });
    const k = (db.banco.contratos ?? []).find((x) => x.id === C);
    const q = ver ? (db.banco.contrato_encerramento_pedidos ?? []).find((x) => x.id === ver) : null;
    const eventos = (db.banco.contrato_eventos ?? []).filter((e) => e.contrato_id === C).map((e) => String(e.tipo)).sort();
    assert.deepEqual(
      { resposta: r.data, contrato: k ? k.status : null, canceladoPor: k ? (k.cancelado_por ?? null) : null, pedido: q ? q.status : null, pedidoMotivo: q ? (q.resolvido_motivo ?? null) : null, eventos },
      { ...caso.esperado, eventos: [...caso.esperado.eventos].sort() },
    );
  });
}

test("P2 (gémeo JS) — o evento do cancelamento leva o autor, o motivo e o pedido", async () => {
  const { db } = montar({ nome: "", funcao: "cancelar", assinaturas: "nenhuma", pedido: "aberto", esperado: CASOS_0381[0].esperado });
  await db.admin.rpc("cancelar_contrato_pela_equipe", { p_contrato: C, p_pedido: P, p_autor: AUTOR });
  const ev = (db.banco.contrato_eventos ?? []).filter((e) => e.tipo === "contrato_cancelado");
  assert.equal(ev.length, 1);
  assert.equal(ev[0].autor_id, AUTOR);
  assert.deepEqual(ev[0].dados, { motivo: MOTIVO_CANCELADO_PELA_EQUIPE, pedido: P });
  const de = await db.admin.rpc("cancelar_contrato_pela_equipe", { p_contrato: C, p_pedido: null, p_autor: AUTOR });
  assert.equal(de.data, "nao_ativo");
  assert.equal((db.banco.contrato_eventos ?? []).filter((e) => e.tipo === "contrato_cancelado").length, 1);
});
