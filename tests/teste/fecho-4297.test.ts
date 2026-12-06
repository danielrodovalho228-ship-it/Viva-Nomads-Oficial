/*
  Fecho da Pista 3 (mordida do PR 4297, segundo contrato da semente, cabeças 0b94ed6bc e f03c4ea3e): o PORTO REAL da semente
  (portoSupabase, o que a corrida em UAT usa) passa as opções ao criarContrato e devolve o id do contrato. Sem isto, o porto
  podia largar o inicioEmDias — o contrato nasceria com a entrada 10 dias atrás (o mesmo beco) — e não haveria número no
  registo, com todos os testes do porto falso verdes. Executado: o porto real com o cliente Supabase verdadeiro, e um
  fetch falso que só responde (nenhuma rede).
  Roda: node --test tests/teste/fecho-4297.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { portoSupabase } from "../../scripts/teste/semear.mjs";

test("F-P: o porto real cria o contrato com a entrada pedida (+10 dias, 60 dias) e devolve o id", async () => {
  const pedidos: { tabela: string; corpo: Record<string, unknown> }[] = [];
  const antes = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = new URL(String(url instanceof Request ? url.url : url));
    const tabela = u.pathname.split("/").pop()!;
    if ((init?.method ?? "GET") === "POST") pedidos.push({ tabela, corpo: JSON.parse(String(init?.body ?? "{}")) });
    const corpo = tabela === "contratos" ? { id: "ae98fe1e-0000-4000-8000-000000000001" } : null;
    return new Response(corpo ? JSON.stringify(corpo) : null, { status: corpo ? 201 : 201, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  try {
    const porto = await portoSupabase({ url: "http://semente.invalid", chaveServico: "servico", chaveAnon: "anon", senha: "x" });
    const id = await porto.criarContrato("p1", "t1", { inicioEmDias: 10 });
    assert.equal(id, "ae98fe1e-0000-4000-8000-000000000001", "o id volta para o registo");
    const bloco = pedidos.find((p) => p.tabela === "contrato_blocos")!.corpo;
    const dia = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
    assert.deepEqual([bloco.inicio, bloco.fim], [dia(10), dia(69)]);
  } finally {
    globalThis.fetch = antes;
  }
});

// Asserções alteradas (ORDEM-DUET 1595, trava 4 da semente, opção i): o porto real renova pela função
// remarcar_bloco_por_assinar (0377) — um POST /rpc, nenhuma escrita direta em contrato_blocos.
test("F-P2: o porto real renova pela função remarcar_bloco_por_assinar (bloco 1 de hoje+10 a hoje+69) e devolve o que ela diz", async () => {
  const antes = globalThis.fetch;
  const corre = async (devolve: boolean) => {
    const pedidos: { metodo: string; caminho: string; corpo: Record<string, unknown> | null }[] = [];
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      const u = new URL(String(url instanceof Request ? url.url : url));
      pedidos.push({ metodo: init?.method ?? "GET", caminho: u.pathname, corpo: init?.body ? JSON.parse(String(init.body)) : null });
      return new Response(JSON.stringify(devolve), { status: 200, headers: { "content-type": "application/json" } });
    }) as typeof fetch;
    const porto = await portoSupabase({ url: "http://semente.invalid", chaveServico: "servico", chaveAnon: "anon", senha: "x" });
    const r = await porto.renovarContrato("c-futuro", { inicioEmDias: 10 });
    return { r, pedidos };
  };
  try {
    const dia = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
    const livre = await corre(true);
    assert.equal(livre.r, true);
    assert.deepEqual(livre.pedidos.map((p) => [p.metodo, p.caminho.replace(/^.*\/rest\/v1/, "")]), [["POST", "/rpc/remarcar_bloco_por_assinar"]]);
    assert.deepEqual(livre.pedidos[0].corpo, { p_contrato: "c-futuro", p_inicio: dia(10), p_fim: dia(69) });
    const assinado = await corre(false);
    assert.equal(assinado.r, false);
    assert.ok(!assinado.pedidos.some((p) => /contrato_blocos/.test(p.caminho)), "nenhuma escrita direta no bloco");
  } finally {
    globalThis.fetch = antes;
  }
});

test("F-P3: se a remarcação falha no banco, o porto real rebenta (a semente não diz 'datas renovadas')", async () => {
  const antes = globalThis.fetch;
  globalThis.fetch = (async () => new Response(JSON.stringify({ code: "42501", message: "permissão negada" }), { status: 403, headers: { "content-type": "application/json" } })) as typeof fetch;
  try {
    const porto = await portoSupabase({ url: "http://semente.invalid", chaveServico: "servico", chaveAnon: "anon", senha: "x" });
    await assert.rejects(porto.renovarContrato("c-futuro", { inicioEmDias: 10 }), /permissão negada/);
  } finally {
    globalThis.fetch = antes;
  }
});
