/*
  E1261 PR 3 — o termo do encerramento sem devolução nova, EXECUTADO (lote 31; ORDEM-DUET 1436, fugas E1 e E2). Corre o
  módulo real da emissão no arnês e1261-harness: a conta da caução, a regra do encerramento e a linha do termo de verdade;
  o PDF, o registo e o e-mail são dublês que guardam o conteúdo.
   - E1: com a caução ainda por devolver, o termo não sai (nem conteúdo, nem documento).
   - E2: o termo de um acordo leva "acordo aceito pelo …" (e o de um resultado, o do resultado), nunca a linha do prazo.
  Roda: node --test src/lib/fiscal/e1261-termo-encerramento.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1261-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const { emitirTermoDoEncerramento } = (await import("./emitir.ts")) as unknown as { emitirTermoDoEncerramento: (id: string) => Promise<{ ok: boolean; motivo?: string }> };

type Linha = Record<string, unknown>;
const g = globalThis as unknown as Record<string, unknown> & { __e1261Conteudos?: unknown[] };
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const FIM = "2026-12-10T15:00:00.000Z";

let db: ReturnType<typeof criarBanco>;
/** A caução de R$ 1.000, R$ 700 devolvidos e confirmados; o fim da disputa de R$ 700. */
function semear(prazo: Linha) {
  db = criarBanco({
    contratos: [{ id: C, tenant_id: MORADOR, property_id: "im1", properties: { owner_id: DONO, title: "Apto Centro", address: "Centro", exact_address: "Rua A, 1", city: "Recife", state: "PE" } }],
    profiles: [
      { id: DONO, full_name: "Dono Teste", cpf: null, cnpj: null, email: "dono@teste.invalid" },
      { id: MORADOR, full_name: "Morador Teste", cpf: null, cnpj: null, email: "morador@teste.invalid" },
    ],
    pagamentos_bloco: [{ contrato_id: C, tipo: "caucao", valor: 1000, confirmado_pelo_inquilino: true, anulado_em: null }],
    conferencias: [{ id: "ce", contrato_id: C, tipo: "entrada", aviso_foto_em: "2026-09-01T12:00:00.000Z" }],
    caucao_desconto_itens: [
      { id: "d1", contrato_id: C, valor: 300, status: "contestado", categoria: "dano", comodo: "Sala" },
      { id: "d2", contrato_id: C, valor: 200, status: "aceito", categoria: "dano", comodo: "Sala" },
    ],
    caucao_acertos: [{ id: "a1", contrato_id: C, tipo: "desconto", caucao_total: 1000, valor_devolvido: 700, status: "desconto_confirmado" }],
    caucao_prazos: [{ contrato_id: C, devolvida_em: FIM, disputa_fim_em: FIM, disputa_saida: "acordo", disputa_valor: 700, disputa_registrado_papel: "morador", ...prazo }],
    documentos_fiscais: [],
    documentos_falhas: [],
  });
  g.__e1261Admin = db.admin;
  g.__e1261Conteudos = [];
}
beforeEach(() => semear({}));
const texto = () => JSON.stringify(g.__e1261Conteudos);

test("E1: com a caução por devolver, o termo do encerramento é recusado, e nada se monta", async () => {
  semear({ devolvida_em: null });
  const r = await emitirTermoDoEncerramento(C);
  assert.deepEqual(r, { ok: false, motivo: "caução não encerrada sem devolução nova" });
  assert.equal(g.__e1261Conteudos!.length, 0, "nenhum conteúdo");
  assert.equal((db.banco.documentos_fiscais ?? []).length, 0, "nenhum documento");
});

test("E2: o termo de um acordo leva 'acordo aceito pelo locatário em 10/12/2026', e nunca a linha do prazo", async () => {
  await emitirTermoDoEncerramento(C);
  assert.ok(g.__e1261Conteudos!.length > 0, "o conteúdo montou-se");
  assert.match(texto(), /acordo aceito pelo locatário em 10\/12\/2026/);
  assert.doesNotMatch(texto(), /prazo de resposta do locatário encerrado/);
});

test("E2: o termo de um resultado leva a linha do resultado, com quem registou", async () => {
  semear({ disputa_saida: "juizado", disputa_registrado_papel: "dono" });
  await emitirTermoDoEncerramento(C);
  assert.match(texto(), /resultado do Juizado Especial registrado pelo proprietário em 10\/12\/2026/);
  assert.doesNotMatch(texto(), /prazo de resposta do locatário encerrado/);
});
