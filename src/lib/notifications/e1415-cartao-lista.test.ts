/*
  E1415 (adenda 2374): o e-mail do pedido compatível LISTA todos os imóveis do dono que combinam com o pedido — até 3
  e depois "e mais N" — no cartão do pedido (antes: só “o melhor”). Corre o DESPACHO REAL (despacharProativos) com o
  harness e1307-harness (só server-only, notify e limite trocados).
  Roda: node --test src/lib/notifications/e1415-cartao-lista.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1307-harness/loader.mjs", import.meta.url);
const { despacharProativos } = await import("./proativos-servidor.ts");

const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const PEDIDO = "e0e0e0e0-0000-4000-8000-000000000002";
const AGORA = new Date("2026-12-04T15:00:00Z");
const g = globalThis as unknown as { __e1307Resultado?: unknown; __e1307Notify?: Record<string, unknown>[] };
let compat: { imovel_id: string; situacao: string; titulo: string; nota: number }[] = [];

function falsoAdmin() {
  return {
    rpc: async (nome: string) => (nome === "compatibilidade_pedidos" ? { data: compat, error: null } : { data: null, error: null }),
    from(tabela: string) {
      let op = "select";
      const filtros: Record<string, unknown> = {};
      const b: Record<string, unknown> = {};
      const ler = () => {
        if (tabela === "emails_proativos") {
          if (op === "update") return [{ id: "L1" }];
          if (filtros.not) return [];
          return [{ id: "L1", evento: "pedido_compativel", ref_id: PEDIDO, extra: { imovel_id: "i2800" }, criado_em: "2026-12-04T10:00:00Z" }];
        }
        if (tabela === "profiles") return { email: "dono@teste.invalid", full_name: "Dono", pausada_em: null, notif_categorias_desligadas: [] };
        if (tabela === "pedidos_moradia")
          return [{ id: PEDIDO, status: "ativo", cidade: "Uberlândia", uf: "MG", data_inicio: "2027-02-01", prazo_meses: 2, qtd_ocupantes: 2, orcamento_mensal: 3500, pets: false, expira_em: null }];
        return [];
      };
      for (const m of ["select", "order", "limit", "gte", "eq", "in", "is"]) b[m] = () => b;
      b.not = () => ((filtros.not = true), b);
      b.update = () => ((op = "update"), b);
      b.insert = () => ((op = "insert"), b);
      b.maybeSingle = async () => ({ data: ler(), error: null });
      b.then = (ok: (v: unknown) => unknown, erro?: (e: unknown) => unknown) => Promise.resolve({ data: ler(), error: null }).then(ok, erro);
      return b;
    },
  };
}

beforeEach(() => {
  g.__e1307Resultado = { email: true, whatsapp: false };
  g.__e1307Notify = [];
});

test("C1 (2374). o cartão do e-mail mostra os dois imóveis do mesmo dono, o de maior nota primeiro", async () => {
  compat = [
    { imovel_id: "i2800", situacao: "compativel", titulo: "Saraiva 2800", nota: 60 },
    { imovel_id: "i3100", situacao: "compativel", titulo: "Central 3100", nota: 70 },
    { imovel_id: "iq", situacao: "quase", titulo: "Quase", nota: 90 },
  ];
  assert.equal(await despacharProativos(falsoAdmin() as never, DONO, AGORA), "enviado");
  const n = g.__e1307Notify![0];
  assert.match(String(n.detailsText), /Combina com “Central 3100” e “Saraiva 2800”/);
  assert.match(String(n.detailsHtml), /Combina com “Central 3100” e “Saraiva 2800”/);
  assert.doesNotMatch(String(n.detailsText), /Quase/, "o 'quase' não entra no aviso");
});

test("C2 (2374). cinco imóveis: três nomes e 'e mais 2'", async () => {
  compat = ["A", "B", "C", "D", "E"].map((t, i) => ({ imovel_id: `i${t}`, situacao: "compativel", titulo: t, nota: 90 - i }));
  await despacharProativos(falsoAdmin() as never, DONO, AGORA);
  assert.match(String(g.__e1307Notify![0].detailsText), /Combina com “A”, “B”, “C” e mais 2/);
});
