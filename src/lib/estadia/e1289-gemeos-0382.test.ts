/*
  E1289 (ESPEC-E1289-v4, secção 8.4; a disciplina do X2): o gémeo falso de cancelar_taxa_de_cancelado é igual ao SQL. A
  tabela única CASOS_0382 (src/lib/testes/casos-0382.ts) corre aqui sobre o gémeo JS do banco falso — e a MESMA tabela
  corre na prova executada da 0382 (T1836, tests/e2e/fixtures/prova-0382.ts) sobre o Postgres de verdade.
  Mais: T1 (a segunda corrida não escreve), T3 (o evento: autor, cobrança, de onde saiu, origem), T5 (origem inválida).
  Roda: node --test src/lib/estadia/e1289-gemeos-0382.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { criarBanco } from "../testes/banco-falso.ts";
import { CASOS_0382, type Caso0382 } from "../testes/casos-0382.ts";

type Linha = Record<string, unknown>;
const AUTOR = "55555555-5555-4555-8555-000000000001";
const C = "77777777-7777-4777-8777-000000000001";
const LEAD = "99999999-9999-4999-8999-000000000001";
const PROPOSTA = "99999999-9999-4999-8999-000000000002";
const TX = "abababab-abab-4bab-8bab-000000000001";

function montar(caso: Caso0382) {
  const agora = new Date().toISOString();
  const contratos: Linha[] =
    caso.contrato === "nenhum"
      ? []
      : [{
          id: C,
          status: caso.contrato,
          lead_id: LEAD,
          proposta_id: PROPOSTA,
          assinado_proprietario_em: caso.assinaturas === "duas" || caso.assinaturas === "so_dono" ? agora : null,
          assinado_inquilino_em: caso.assinaturas === "duas" || caso.assinaturas === "so_morador" ? agora : null,
        }];
  const t = caso.taxa;
  const cobrancas_fechamento: Linha[] =
    t === "nenhuma"
      ? []
      : [{ id: TX, tipo: "comissao", lead_id: LEAD, proposta_id: t === "pendente_de_outra_proposta" ? "outra" : PROPOSTA, status: t === "pendente_de_outra_proposta" ? "pendente" : t, cancelada_em: t === "cancelado" ? agora : null, cancelada_de: t === "cancelado" ? "pendente" : null }];
  return criarBanco({ contratos, cobrancas_fechamento, contrato_eventos: [] });
}
const taxaCancelada = (db: ReturnType<typeof criarBanco>) => (db.banco.contrato_eventos ?? []).filter((e) => e.tipo === "taxa_cancelada");

for (const caso of CASOS_0382) {
  test(`T (gémeo JS) — ${caso.nome}`, async () => {
    const db = montar(caso);
    const r = await db.admin.rpc("cancelar_taxa_de_cancelado", { p_contrato: C, p_autor: AUTOR, p_origem: caso.origem ?? "equipe" });
    const tx = (db.banco.cobrancas_fechamento ?? [])[0];
    const agoraCancelada = r.data === "cancelada";
    assert.deepEqual(
      { resposta: r.data, taxa: tx ? tx.status : null, de: agoraCancelada ? (tx.cancelada_de ?? null) : null, eventos: taxaCancelada(db).length },
      caso.esperado,
    );
  });
}

test("T1/T3 (gémeo JS) — uma escrita só: a segunda corrida devolve ja_cancelada, sem segundo evento e com a mesma hora", async () => {
  const db = montar(CASOS_0382[0]);
  await db.admin.rpc("cancelar_taxa_de_cancelado", { p_contrato: C, p_autor: AUTOR, p_origem: "equipe" });
  const hora = (db.banco.cobrancas_fechamento ?? [])[0].cancelada_em;
  assert.ok(hora, "cancelada_em gravada");
  const ev = taxaCancelada(db);
  assert.equal(ev.length, 1);
  assert.equal(ev[0].contrato_id, C);
  assert.equal(ev[0].autor_id, AUTOR);
  assert.deepEqual(ev[0].dados, { cobranca: TX, de: "pendente", origem: "equipe" });
  const de = await db.admin.rpc("cancelar_taxa_de_cancelado", { p_contrato: C, p_autor: AUTOR, p_origem: "central" });
  assert.equal(de.data, "ja_cancelada");
  assert.equal(taxaCancelada(db).length, 1);
  assert.equal((db.banco.cobrancas_fechamento ?? [])[0].cancelada_em, hora);
});

test("T3 (gémeo JS) — a rotina grava o evento com o autor vazio", async () => {
  const db = montar(CASOS_0382[1]);
  await db.admin.rpc("cancelar_taxa_de_cancelado", { p_contrato: C, p_autor: null, p_origem: "rotina" });
  const ev = taxaCancelada(db);
  assert.equal(ev.length, 1);
  assert.equal(ev[0].autor_id, null);
  assert.deepEqual(ev[0].dados, { cobranca: TX, de: "vencido", origem: "rotina" });
});

test("T5 (gémeo JS) — a origem inválida recusa com 22023 e nada muda", async () => {
  const db = montar(CASOS_0382[0]);
  const r = await db.admin.rpc("cancelar_taxa_de_cancelado", { p_contrato: C, p_autor: AUTOR, p_origem: "outra" });
  assert.equal(r.error?.code, "22023");
  assert.equal((db.banco.cobrancas_fechamento ?? [])[0].status, "pendente");
  assert.equal(taxaCancelada(db).length, 0);
});
