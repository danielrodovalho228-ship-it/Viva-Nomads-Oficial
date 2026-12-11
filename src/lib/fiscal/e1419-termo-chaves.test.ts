/*
  E1419 (ORDEM-DUET-2386) — a data da entrega das chaves no termo do encerramento, EXECUTADO no arnês e1261-harness:
  a emissão real lê conferencias.chaves_entregues_em da saída e o termo mostra "Chaves entregues em"; sem a data, ou com
  a data só noutra conferência, nenhuma linha. Os R$ 700 de R$ 1.000 → "Descontos: R$ 300,00" (a lista não fica vazia).
  Roda: node --test src/lib/fiscal/e1419-termo-chaves.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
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

function semear(conferencias: Linha[], o: { itens?: Linha[]; acertos?: Linha[]; prazo?: Linha } = {}) {
  const db = criarBanco({
    contratos: [{ id: C, tenant_id: MORADOR, property_id: "im1", properties: { owner_id: DONO, title: "Apto Centro", address: "Centro", exact_address: "Rua A, 1", city: "Recife", state: "PE" } }],
    profiles: [
      { id: DONO, full_name: "Dono Teste", cpf: null, cnpj: null, email: "dono@teste.invalid" },
      { id: MORADOR, full_name: "Morador Teste", cpf: null, cnpj: null, email: "morador@teste.invalid" },
    ],
    pagamentos_bloco: [{ contrato_id: C, tipo: "caucao", valor: 1000, confirmado_pelo_inquilino: true, anulado_em: null }],
    conferencias,
    caucao_desconto_itens: o.itens ?? [
      { id: "d1", contrato_id: C, valor: 300, status: "contestado", categoria: "dano", comodo: "Sala" },
      { id: "d2", contrato_id: C, valor: 200, status: "aceito", categoria: "dano", comodo: "Sala" },
    ],
    caucao_acertos: o.acertos ?? [{ id: "a1", contrato_id: C, tipo: "desconto", caucao_total: 1000, valor_devolvido: 700, status: "desconto_confirmado" }],
    caucao_prazos: [{ contrato_id: C, devolvida_em: FIM, disputa_fim_em: FIM, disputa_saida: "acordo", disputa_valor: 700, disputa_registrado_papel: "morador", ...o.prazo }],
    documentos_fiscais: [],
    documentos_falhas: [],
  });
  g.__e1261Admin = db.admin;
  g.__e1261Conteudos = [];
}
const quadro = () => (g.__e1261Conteudos!.at(-1) as { quadro: [string, string][] }).quadro;

test("com a data na conferência de saída, o termo traz \"Chaves entregues em: 30/11/2026\"", async () => {
  semear([{ id: "ce", contrato_id: C, tipo: "entrada", aviso_foto_em: "2026-09-01T12:00:00.000Z" }, { id: "cs", contrato_id: C, tipo: "saida", chaves_entregues_em: "2026-11-30" }]);
  const r = await emitirTermoDoEncerramento(C);
  assert.ok(g.__e1261Conteudos!.length > 0, `o termo montou-se: ${JSON.stringify(r)}`);
  assert.ok(quadro().some(([a, b]) => a === "Chaves entregues em" && b === "30/11/2026"), JSON.stringify(quadro()));
  assert.ok(quadro().some(([a, b]) => a === "Descontos" && b === "R$ 300,00"));
});

test("sem a data (ou com ela só na entrada), nenhuma linha das chaves", async () => {
  semear([{ id: "ce", contrato_id: C, tipo: "entrada", aviso_foto_em: "2026-09-01T12:00:00.000Z", chaves_entregues_em: "2026-11-30" }, { id: "cs", contrato_id: C, tipo: "saida", chaves_entregues_em: null }]);
  const r = await emitirTermoDoEncerramento(C);
  assert.ok(g.__e1261Conteudos!.length > 0, `o termo montou-se: ${JSON.stringify(r)}`);
  assert.ok(!quadro().some(([a]) => a === "Chaves entregues em"));
});

test("o termo sem devolução (os descontos cobrem a caução) também traz a data das chaves", async () => {
  semear([{ id: "ce", contrato_id: C, tipo: "entrada", aviso_foto_em: "2026-09-01T12:00:00.000Z" }, { id: "cs", contrato_id: C, tipo: "saida", chaves_entregues_em: "2026-11-29" }], {
    itens: [{ id: "d1", contrato_id: C, valor: 600, status: "aceito", categoria: "dano", comodo: "Sala" }, { id: "d2", contrato_id: C, valor: 400, status: "aceito", categoria: "dano", comodo: "Sala" }],
    acertos: [],
    prazo: { disputa_fim_em: null, disputa_saida: null, disputa_valor: null, disputa_registrado_papel: null },
  });
  const r = await emitirTermoDoEncerramento(C);
  assert.ok(g.__e1261Conteudos!.length > 0, `o termo montou-se: ${JSON.stringify(r)}`);
  assert.ok(quadro().some(([a, b]) => a === "Total devolvido" && b === "R$ 0,00"), "é o termo sem devolução");
  assert.ok(quadro().some(([a, b]) => a === "Chaves entregues em" && b === "29/11/2026"), JSON.stringify(quadro()));
});
