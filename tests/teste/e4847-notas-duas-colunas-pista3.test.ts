/*
  Limpeza da estadia curta (c1271091, cura das notas fiscais), mordida da Pista 3: o porto real lê as notas pelas DUAS
  colunas que as ligam ao contrato (DOCUMENTOS_QUE_FICAM: contrato_id e encerramento_contrato_id). Uma nota ligada só
  pelo encerramento escapava ao relato e à releitura final ("0 notas ligadas") se o porto lesse só uma coluna.
  E o porto só LÊ documentos_fiscais: nunca apaga nem atualiza.
  Roda: node --test tests/teste/e4847-notas-duas-colunas-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { DOCUMENTOS_QUE_FICAM, portoSupabase } from "../../scripts/teste/limpar-estadia-curta.mjs";

test("P3-N1 o porto lê as notas pelas duas colunas de DOCUMENTOS_QUE_FICAM, só leitura", async () => {
  const chamadas: string[] = [];
  const consulta = {
    select(cols: string) {
      chamadas.push(`select:${cols}`);
      return consulta;
    },
    or(filtro: string) {
      chamadas.push(`or:${filtro}`);
      return Promise.resolve({ data: [{ id: "nf-1" }], error: null });
    },
    in(col: string, ids: string[]) {
      chamadas.push(`in:${col}:${ids}`);
      return Promise.resolve({ data: [], error: null });
    },
    eq(col: string, v: string) {
      chamadas.push(`eq:${col}:${v}`);
      return Promise.resolve({ data: [], error: null });
    },
    delete() {
      chamadas.push("delete");
      return consulta;
    },
    update() {
      chamadas.push("update");
      return consulta;
    },
  };
  const admin = {
    from(tabela: string) {
      chamadas.push(`from:${tabela}`);
      return consulta;
    },
  };
  const r = await portoSupabase(admin as never).documentosFiscais(["c-1", "c-2"]);
  assert.deepEqual(r, [{ id: "nf-1" }]);
  assert.equal(chamadas[0], "from:documentos_fiscais");
  const or = chamadas.find((c) => c.startsWith("or:"));
  assert.ok(or, `lê com um filtro OR: ${chamadas.join(" | ")}`);
  for (const { coluna } of DOCUMENTOS_QUE_FICAM) assert.ok(or.includes(`${coluna}.in.(c-1,c-2)`), `${coluna} no filtro: ${or}`);
  assert.match(chamadas.find((c) => c.startsWith("select:")) ?? "", /\bcontrato_id\b.*\bencerramento_contrato_id\b/);
  assert.ok(!chamadas.includes("delete") && !chamadas.includes("update"), "só leitura");
});
