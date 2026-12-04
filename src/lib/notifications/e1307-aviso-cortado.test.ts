/*
  E1307 (Central; nasceu das dúvidas do E1161, ORDEM-DUET-1740/1805): o número "Avisos enviados (30 dias)" de
  /admin/pedidos lê pedido_avisos (admin_metricas_pedidos, 0064: canal 'resumo' + canal 'email' com enviado_em). Desde
  o E1161, um e-mail de pedido compatível CORTADO pelo interruptor "Avisos por e-mail" fica como entregue na fila (o sino
  chegou; sem reenvio) — e a origem era marcada como enviada, o que contava o corte como "resumo enviado".
  A correcção lê o `emailCortado` que o notify() já devolve: a linha do aviso passa a canal 'nenhum', com o motivo que já
  existe para "notificações desligadas", e NÃO ganha enviado_em. Assim sai do número do admin, não volta ao disparo
  diário (que só pega canal 'resumo' sem enviado_em) e a fila continua sem reenvio (E1161 intacto).
  Corre o DESPACHO REAL (despacharProativos), com o harness e1307-harness (só server-only, notify e limite trocados).
  Roda: node --test src/lib/notifications/e1307-aviso-cortado.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1307-harness/loader.mjs", import.meta.url);
const { despacharProativos } = await import("./proativos-servidor.ts");
const { estadoDoAviso } = await import("../data/avisos-pedido-estado.ts");

const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const PEDIDO = "e0e0e0e0-0000-4000-8000-000000000002";
const PEDIDO2 = "e0e0e0e0-0000-4000-8000-000000000004";
const IMOVEL = "f0f0f0f0-0000-4000-8000-000000000003";
// 15h UTC = 12h em Brasília: fora do silêncio.
const AGORA = new Date("2026-12-04T15:00:00Z");

type Escrita = { tabela: string; op: string; valores: Record<string, unknown>; filtros: Record<string, unknown> };
const g = globalThis as unknown as { __e1307Resultado?: unknown; __e1307Notify?: unknown[] };
let escritas: Escrita[] = [];
// P8 (Pista 3): os pedidos que a fila devolve num lote; E1307-1 e E1307-2 usam dois (o e-mail sai agrupado).
let pedidosDoLote: string[] = [PEDIDO];
beforeEach(() => {
  escritas = [];
  pedidosDoLote = [PEDIDO];
  g.__e1307Notify = [];
});

/** Falso do cliente admin: responde ao que o despacho do pedido compatível lê e grava cada escrita. */
function falsoAdmin() {
  return {
    rpc: async (nome: string) =>
      nome === "compatibilidade_pedidos" ? { data: [{ imovel_id: IMOVEL, situacao: "compativel", titulo: "Casa do teste" }], error: null } : { data: null, error: null },
    from(tabela: string) {
      const filtros: Record<string, unknown> = {};
      let op = "select";
      let valores: Record<string, unknown> = {};
      const b: Record<string, unknown> = {};
      const ler = () => {
        if (tabela === "emails_proativos") {
          if (op === "update") return pedidosDoLote.map((_, i) => ({ id: `L${i + 1}` }));
          if (filtros["not:enviado_em"]) return [];
          return pedidosDoLote.map((p, i) => ({ id: `L${i + 1}`, evento: "pedido_compativel", ref_id: p, extra: { imovel_id: IMOVEL }, criado_em: "2026-12-04T10:00:00Z" }));
        }
        if (tabela === "profiles") return { email: "dono@teste.invalid", full_name: "Dono Teste", pausada_em: null, notif_categorias_desligadas: [] };
        if (tabela === "pedidos_moradia")
          return pedidosDoLote.map((id) => ({ id, status: "ativo", cidade: "Uberlândia", uf: "MG", data_inicio: "2027-01-10", prazo_meses: 3, qtd_ocupantes: 1, orcamento_mensal: 3000, pets: false, expira_em: null }));
        return [];
      };
      const resposta = () => {
        if (op !== "select") escritas.push({ tabela, op, valores, filtros: { ...filtros } });
        return { data: ler(), error: null };
      };
      for (const m of ["select", "order", "limit", "gte"]) b[m] = () => b;
      b.eq = (k: string, v: unknown) => ((filtros[`eq:${k}`] = v), b);
      b.in = (k: string, v: unknown) => ((filtros[`in:${k}`] = v), b);
      b.is = (k: string, v: unknown) => ((filtros[`is:${k}`] = v), b);
      b.not = (k: string) => ((filtros[`not:${k}`] = true), b);
      b.update = (v: Record<string, unknown>) => ((op = "update"), (valores = v), b);
      b.insert = (v: Record<string, unknown>) => ((op = "insert"), (valores = v), b);
      b.delete = () => ((op = "delete"), b);
      b.maybeSingle = async () => resposta();
      b.then = (ok: (v: unknown) => unknown, erro?: (e: unknown) => unknown) => Promise.resolve(resposta()).then(ok, erro);
      return b;
    },
  };
}

const escritasDoAviso = () => escritas.filter((e) => e.tabela === "pedido_avisos");

test("E1307-1: e-mail CORTADO pelo interruptor — o aviso do pedido não conta como enviado (canal 'nenhum', sem enviado_em)", async () => {
  g.__e1307Resultado = { email: false, whatsapp: false, emailCortado: true };
  pedidosDoLote = [PEDIDO, PEDIDO2];
  const r = await despacharProativos(falsoAdmin() as never, DONO, AGORA);
  assert.equal(g.__e1307Notify!.length, 1, "o despacho real chamou o notify uma vez");
  assert.equal(r, "enviado", "a fila continua como entregue (E1161: o sino chegou, sem reenvio)");
  const av = escritasDoAviso();
  assert.equal(av.length, 1, "uma escrita na linha do aviso");
  assert.deepEqual(av[0].valores, { canal: "nenhum", motivo_nao_envio: "notificacoes_desligadas" });
  assert.ok(!("enviado_em" in av[0].valores), "o corte nunca ganha enviado_em");
  assert.equal(av[0].filtros["eq:dono_id"], DONO);
  assert.deepEqual(av[0].filtros["in:pedido_id"], [PEDIDO, PEDIDO2], "os dois pedidos do lote, não só o primeiro");
  assert.equal(av[0].filtros["is:enviado_em"], null, "só a linha ainda não enviada");
  // E1161 intacto: a linha da fila não volta (nenhum update que zere enviado_em/envio_id).
  assert.ok(!escritas.some((e) => e.tabela === "emails_proativos" && e.valores.enviado_em === null), "a fila não volta");
});

test("E1307-2: e-mail que SAIU — o aviso fica como enviado, como antes (enviado_em = agora; canal intacto)", async () => {
  g.__e1307Resultado = { email: true, whatsapp: false };
  pedidosDoLote = [PEDIDO, PEDIDO2];
  const r = await despacharProativos(falsoAdmin() as never, DONO, AGORA);
  assert.equal(r, "enviado");
  const av = escritasDoAviso();
  assert.equal(av.length, 1);
  assert.deepEqual(av[0].valores, { enviado_em: AGORA.toISOString() });
  assert.deepEqual(av[0].filtros["in:pedido_id"], [PEDIDO, PEDIDO2], "os dois pedidos do lote, não só o primeiro");
});

test("E1307-3: e-mail que FALHOU (não saiu nem foi cortado) — nada na linha do aviso; a fila volta (como antes)", async () => {
  g.__e1307Resultado = { email: false, whatsapp: false };
  const r = await despacharProativos(falsoAdmin() as never, DONO, AGORA);
  assert.equal(r, "vazio");
  assert.equal(escritasDoAviso().length, 0);
  assert.ok(escritas.some((e) => e.tabela === "emails_proativos" && e.valores.enviado_em === null), "a fila volta");
});

// ORDEM-DUET-1828, decisão 3: a linha do aviso passa pelos três estados no despacho real.
test("E1307-4: o aviso na fila sai do despacho como 'enviada' (e-mail saiu) ou 'cortada' (interruptor) — nunca 'enviada' por estar na fila", async () => {
  const naFila = { canal: "resumo", enviado_em: null as string | null, motivo_nao_envio: "resumo_diario" };
  assert.equal(estadoDoAviso(naFila), "na_fila");
  for (const [resultado, esperado] of [
    [{ email: true, whatsapp: false }, "enviada"],
    [{ email: false, whatsapp: false, emailCortado: true }, "cortada"],
  ] as const) {
    escritas = [];
    g.__e1307Resultado = resultado;
    await despacharProativos(falsoAdmin() as never, DONO, AGORA);
    const av = escritasDoAviso();
    assert.equal(av.length, 1);
    assert.equal(estadoDoAviso({ ...naFila, ...(av[0].valores as object) }), esperado);
  }
});
