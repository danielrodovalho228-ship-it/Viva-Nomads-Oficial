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

test("F-P2: o porto real renova o contrato de entrada futura por assinar (bloco 1 de hoje+10 a hoje+69) e não renova o assinado", async () => {
  const antes = globalThis.fetch;
  const corre = async (contrato: Record<string, unknown>) => {
    const pedidos: { metodo: string; tabela: string; busca: string; corpo: Record<string, unknown> | null }[] = [];
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      const u = new URL(String(url instanceof Request ? url.url : url));
      const tabela = u.pathname.split("/").pop()!;
      const metodo = init?.method ?? "GET";
      pedidos.push({ metodo, tabela, busca: u.search, corpo: init?.body ? JSON.parse(String(init.body)) : null });
      if (metodo === "GET" && tabela === "contratos") return new Response(JSON.stringify([contrato]), { status: 200, headers: { "content-type": "application/json" } });
      return new Response(null, { status: 204 });
    }) as typeof fetch;
    const porto = await portoSupabase({ url: "http://semente.invalid", chaveServico: "servico", chaveAnon: "anon", senha: "x" });
    const r = await porto.renovarContrato("c-futuro", { inicioEmDias: 10 });
    return { r, escritas: pedidos.filter((p) => p.metodo !== "GET") };
  };
  try {
    const dia = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
    const livre = await corre({ id: "c-futuro", status: "ativo", assinado_proprietario_em: null, assinado_inquilino_em: null });
    assert.equal(livre.r, true);
    assert.equal(livre.escritas.length, 1);
    assert.equal(livre.escritas[0].tabela, "contrato_blocos");
    assert.deepEqual([livre.escritas[0].corpo!.inicio, livre.escritas[0].corpo!.fim], [dia(10), dia(69)]);
    assert.match(livre.escritas[0].busca, /contrato_id=eq\.c-futuro/);
    assert.match(livre.escritas[0].busca, /numero_bloco=eq\.1/);
    const assinado = await corre({ id: "c-futuro", status: "ativo", assinado_proprietario_em: "2026-12-01T10:00:00Z", assinado_inquilino_em: null });
    assert.equal(assinado.r, false);
    assert.deepEqual(assinado.escritas, []);
  } finally {
    globalThis.fetch = antes;
  }
});

test("F-P3: se a renovação do bloco falha no banco, o porto real rebenta (a semente não diz 'datas renovadas')", async () => {
  const antes = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const tabela = new URL(String(url instanceof Request ? url.url : url)).pathname.split("/").pop()!;
    if ((init?.method ?? "GET") === "GET" && tabela === "contratos")
      return new Response(JSON.stringify([{ id: "c-futuro", status: "ativo", assinado_proprietario_em: null, assinado_inquilino_em: null }]), { status: 200, headers: { "content-type": "application/json" } });
    return new Response(JSON.stringify({ code: "42501", message: "permissão negada" }), { status: 403, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  try {
    const porto = await portoSupabase({ url: "http://semente.invalid", chaveServico: "servico", chaveAnon: "anon", senha: "x" });
    await assert.rejects(porto.renovarContrato("c-futuro", { inicioEmDias: 10 }), /permissão negada/);
  } finally {
    globalThis.fetch = antes;
  }
});
