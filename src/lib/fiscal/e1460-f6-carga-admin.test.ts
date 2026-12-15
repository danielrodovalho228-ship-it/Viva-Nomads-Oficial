/*
  E1460 fatia 6, pelo COMPORTAMENTO: a carga do contrato no admin (carregarContratoAdmin) põe o estado do documento ao
  lado de cada pagamento, lendo da fila "Documentos com falha" só o id do pagamento; se essa leitura falhar, a carga
  LANÇA (achado 41: nunca "em falta" no lugar de "erro"). Corre o módulo REAL pelo harness do E1074.
  Roda: node --test src/lib/fiscal/e1460-f6-carga-admin.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

register("../data/e1074-harness/loader.mjs", import.meta.url);
const { carregarContratoAdmin } = await import("../data/contrato-admin.ts");

const g = globalThis as unknown as { __e1074Db: unknown; __e1074Base: unknown };
const CONTRATO = "11111111-2222-4333-8444-555555555555";
const PG = (n: number, extra: Record<string, unknown> = {}) => ({
  id: `aaaaaaaa-0000-4000-8000-00000000000${n}`,
  tipo: "aluguel",
  valor: 2500,
  forma: "pix",
  data_pagamento: `2026-11-2${n}`,
  confirmado_pelo_inquilino: true,
  confirmado_em: `2026-11-2${n}T22:31:00Z`,
  anulado_em: null,
  anulado_motivo: null,
  created_at: `2026-11-2${n}T22:20:00Z`,
  ...extra,
});
const PAGAMENTOS = [PG(1), PG(2), PG(3), PG(4, { confirmado_pelo_inquilino: false, confirmado_em: null }), PG(5, { anulado_em: "2026-11-26T10:00:00Z" })];

const BASE = { id: CONTRATO, selo: "Em vigência", nomes: { proprietario: "Dono", inquilino: "Morador" }, criadoEm: "2026-11-20T18:00:00Z", visao: { imovel: "Studio Centro", resumo: ["Contrato de teste"], prazoConferenciaEm: null, prazoConferenciaSaidaEm: null } };

function dbFalso(falhas: { data: unknown; error: unknown }) {
  const lidas: { tabela: string; colunas?: string }[] = [];
  const linhas: Record<string, { data: unknown; error: unknown }> = {
    contratos: { data: { created_at: "2026-11-20T18:00:00Z", assinado_proprietario_em: null, assinado_inquilino_em: null, property_id: null, aluguel_mensal: 2500, prazo_total_dias: 30, comissao_valor: null, comissao_percent: null, leads: null, properties: null, contrato_blocos: [] }, error: null },
    contrato_assinaturas: { data: [], error: null },
    pagamentos_bloco: { data: PAGAMENTOS, error: null },
    conferencias: { data: [], error: null },
    contrato_aditivos: { data: [], error: null },
    documentos_fiscais: { data: [{ tipo: "recibo_aluguel", numero: "REC-2026-000123", pagamento_id: PG(1).id, anulado_em: null }], error: null },
    documentos_falhas: falhas,
  };
  return {
    lidas,
    from(tabela: string) {
      const r = linhas[tabela] ?? { data: [], error: null };
      const b: Record<string, unknown> = {};
      for (const m of ["eq", "in", "order", "is", "not", "limit"]) b[m] = () => b;
      b.select = (colunas?: string) => (lidas.push({ tabela, colunas }), b);
      b.maybeSingle = async () => r;
      b.single = async () => r;
      b.then = (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(r).then(ok, ko);
      return b;
    },
    storage: { from: () => ({ createSignedUrl: async () => ({ data: null, error: null }), createSignedUrls: async () => ({ data: [], error: null }) }) },
  };
}

test("C1 gerado, erro (falha aberta), em falta; por confirmar e anulado sem estado; da fila só o id do pagamento", async () => {
  const db = dbFalso({ data: [{ pagamento_id: PG(2).id }], error: null });
  g.__e1074Db = db;
  g.__e1074Base = BASE;
  const c = await carregarContratoAdmin(CONTRATO);
  assert.ok(c);
  assert.deepEqual(c.estadosDocumento, ["gerado", "erro", "em_falta", null, null]);
  assert.deepEqual(db.lidas.filter((l) => l.tabela === "documentos_falhas").map((l) => l.colunas), ["pagamento_id"]);
});

test("C2 a leitura da fila falha → a carga LANÇA (nunca 'em falta' no lugar de 'erro')", async () => {
  g.__e1074Db = dbFalso({ data: null, error: { message: "permission denied for table documentos_falhas" } });
  g.__e1074Base = BASE;
  await assert.rejects(carregarContratoAdmin(CONTRATO), /documentos_falhas/);
});
