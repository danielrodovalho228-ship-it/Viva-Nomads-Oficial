/*
  Central, fatia 4e: o servidor REAL do rasto (src/lib/central/rasto-servidor.ts), com um dublê do cliente Supabase que
  respeita os filtros, a ordem, o limite e a contagem pedidos. Pista 3 (#4658):
   S1 resolverContrato: o número público só abre o caso quando dá exactamente UM contrato. Dois contratos com o mesmo
      número (o .limit(2) é o que os vê) dão null, nunca o primeiro;
   L1 lerCaso: o caso maior do que o limite não sai incompleto em silêncio. Lêem-se as entradas MAIS RECENTES (a própria
      consulta incluída) e o corte vem dito, com o total;
   L2 qualquer leitura que falha lança.
  Roda: node --test src/lib/central/rasto-servidor.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

register("./rasto-harness/loader.mjs", import.meta.url);
const { resolverContrato, lerCaso } = await import("./rasto-servidor.ts");

type Linha = Record<string, unknown>;
function cliente(tabelas: Record<string, Linha[]>, falha: string | null = null) {
  return {
    from(tabela: string) {
      let linhas = [...(tabelas[tabela] ?? [])];
      let contar = false;
      let limite = Infinity;
      const q: Record<string, unknown> = {};
      q.select = (_c: string, o?: { count?: string }) => ((contar = o?.count === "exact"), q);
      q.eq = (c: string, v: unknown) => ((linhas = linhas.filter((l) => l[c] === v)), q);
      q.order = (c: string, o: { ascending: boolean }) => {
        linhas.sort((a, b) => (String(a[c]) < String(b[c]) ? -1 : String(a[c]) > String(b[c]) ? 1 : 0) * (o.ascending ? 1 : -1));
        return q;
      };
      q.limit = (n: number) => ((limite = n), q);
      const resposta = () =>
        tabela === falha ? { data: null, error: { message: "falha" }, count: null } : { data: linhas.slice(0, limite), error: null, count: contar ? linhas.length : null };
      q.maybeSingle = () => Promise.resolve({ ...resposta(), data: resposta().data?.[0] ?? null });
      q.then = (ok: (r: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(resposta()).then(ok, ko);
      return q;
    },
  } as never;
}

const X = "aaaaaaaa-0000-4000-8000-000000000001";
const Y = "bbbbbbbb-0000-4000-8000-000000000002";
const doc = (ref_id: string) => ({ prefixo: "VN-CT", numero: "VN-CT-AAAAAAAA", ref_tabela: "contratos", ref_id });

test("S1: o número público com um contrato abre-o; com dois contratos, nada", async () => {
  assert.equal(await resolverContrato(cliente({ documentos_registro: [doc(X)] }), { ref: "VN-CT-AAAAAAAA" }), X);
  assert.equal(await resolverContrato(cliente({ documentos_registro: [doc(X), doc(X)] }), { ref: "VN-CT-AAAAAAAA" }), X);
  assert.equal(await resolverContrato(cliente({ documentos_registro: [doc(X), doc(Y)] }), { ref: "VN-CT-AAAAAAAA" }), null);
  assert.equal(await resolverContrato(cliente({ documentos_registro: [] }), { ref: "VN-CT-AAAAAAAA" }), null);
  assert.equal(await resolverContrato(cliente({ contratos: [{ id: X }] }), { id: X }), X);
});

const contrato = { id: X, created_at: "2026-11-05T12:00:00Z", assinado_proprietario_em: null, assinado_inquilino_em: null, encerrado_em: null };
const instante = (k: number) => new Date(Date.UTC(2026, 10, 6) + k * 60_000).toISOString();

test("L1: o caso maior do que o limite traz as entradas mais recentes e diz o corte", async () => {
  const registo = Array.from({ length: 501 }, (_, k) => ({ alvo_tipo: "contrato", alvo_id: X, acao: "caso_consultado", autor_nome: "Allinne", motivo: null, criado_em: instante(k) }));
  const caso = (await lerCaso(cliente({ contratos: [contrato], registo_acoes_equipe: registo }), X))!;
  assert.equal(caso.acoes.length, 500);
  // As mais recentes ficam (a própria consulta é a última), e a mais antiga sai; a ordem que chega é a do tempo.
  assert.equal(caso.acoes.at(-1)!.criado_em, instante(500));
  assert.equal(caso.acoes[0].criado_em, instante(1));
  assert.deepEqual(caso.cortes.filter((c) => c.total > c.mostrados), [{ o_que: "registo da equipe", total: 501, mostrados: 500 }]);
});

test("L1: o caso que cabe não tem corte", async () => {
  const caso = (await lerCaso(cliente({ contratos: [contrato], registo_acoes_equipe: [{ alvo_tipo: "contrato", alvo_id: X, acao: "caso_consultado", autor_nome: "A", motivo: null, criado_em: instante(0) }] }), X))!;
  assert.equal(caso.acoes.length, 1);
  assert.deepEqual(caso.cortes.filter((c) => c.total > c.mostrados), []);
});

test("L2: qualquer leitura que falha lança; contrato que não existe é null", async () => {
  for (const t of ["contratos", "pagamentos_bloco", "vistorias", "caucao_acertos", "registo_acoes_equipe"]) {
    await assert.rejects(lerCaso(cliente({ contratos: [contrato] }, t), X), /Não foi possível ler o caso\./, t);
  }
  assert.equal(await lerCaso(cliente({}), X), null);
});
