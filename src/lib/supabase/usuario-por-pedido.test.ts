/*
  §28 (desempenho do morador) — a confirmação da sessão (GET /auth/v1/user) UMA vez por pedido ao servidor.
  Roda: node --test --experimental-strip-types src/lib/supabase/usuario-por-pedido.test.ts

  Medido no laboratório (17/12): uma ação do servidor pagava de 2 a 4 getUser e a rota /api/painel/contadores pagava 7,
  todos com o MESMO token, no MESMO pedido. Na montagem de uma página o Next já partilha GETs iguais; nas ações e nas
  rotas, não. A regra: dentro de um pedido, a mesma pergunta ao Auth com o mesmo token tem uma resposta só.
  Não muda quem pode ver o quê: é a mesma resposta do Auth, reaproveitada enquanto o pedido dura.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fetchComUsuarioPorPedido } from "./usuario-por-pedido.ts";

const AUTH = "http://sb.test/auth/v1/user";
const comToken = (t: string, metodo = "GET"): RequestInit => ({ method: metodo, headers: { Authorization: `Bearer ${t}`, apikey: "k" } });

function falso(respostas: Array<() => Response | Promise<Response>> = []) {
  const chamadas: string[] = [];
  let i = 0;
  const base = (async (input: RequestInfo | URL, init?: RequestInit) => {
    chamadas.push(`${(init?.method ?? "GET").toUpperCase()} ${String(input)}`);
    const r = respostas[i++];
    if (r) return r();
    return new Response(JSON.stringify({ id: "u1", n: i }), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return { base, chamadas };
}

test("no mesmo pedido e com o mesmo token, o getUser vai ao Auth uma vez (também em paralelo)", async () => {
  const { base, chamadas } = falso();
  const f = fetchComUsuarioPorPedido(base, {});
  const [a, b, c] = await Promise.all([f(AUTH, comToken("T")), f(AUTH, comToken("T")), f(AUTH, comToken("T"))]);
  const d = await f(AUTH, comToken("T"));
  assert.equal(chamadas.length, 1);
  for (const r of [a, b, c, d]) {
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { id: "u1", n: 1 }); // cada um lê o seu corpo (Response nova)
  }
});

test("outro pedido, ou outro token, pergunta de novo", async () => {
  const { base, chamadas } = falso();
  const pedidoA = {};
  await fetchComUsuarioPorPedido(base, pedidoA)(AUTH, comToken("T"));
  await fetchComUsuarioPorPedido(base, {})(AUTH, comToken("T"));
  await fetchComUsuarioPorPedido(base, pedidoA)(AUTH, comToken("OUTRO"));
  assert.equal(chamadas.length, 3);
});

test("um mesmo pedido partilha a resposta entre clientes diferentes (é o pedido que manda, não o cliente)", async () => {
  const { base, chamadas } = falso();
  const pedido = {};
  await fetchComUsuarioPorPedido(base, pedido)(AUTH, comToken("T"));
  await fetchComUsuarioPorPedido(base, pedido)(AUTH, comToken("T"));
  assert.equal(chamadas.length, 1);
});

test("resposta que não é 200 não fica guardada: a nova tentativa (E1093) vai ao Auth", async () => {
  const { base, chamadas } = falso([() => new Response("{}", { status: 503 }), () => new Response("{}", { status: 429 })]);
  const f = fetchComUsuarioPorPedido(base, {});
  assert.equal((await f(AUTH, comToken("T"))).status, 503);
  assert.equal((await f(AUTH, comToken("T"))).status, 429);
  assert.equal((await f(AUTH, comToken("T"))).status, 200);
  assert.equal(chamadas.length, 3);
});

test("falha de rede não fica guardada e chega a quem chamou", async () => {
  const { base, chamadas } = falso([() => Promise.reject(new TypeError("fetch failed"))]);
  const f = fetchComUsuarioPorPedido(base, {});
  await assert.rejects(f(AUTH, comToken("T")), /fetch failed/);
  assert.equal((await f(AUTH, comToken("T"))).status, 200);
  assert.equal(chamadas.length, 2);
});

test("qualquer escrita no Auth (renovar, sair, mudar o usuário) esquece o que o pedido guardou", async () => {
  const { base, chamadas } = falso();
  const f = fetchComUsuarioPorPedido(base, {});
  await f(AUTH, comToken("T"));
  await f(AUTH, comToken("T", "PUT")); // updateUser
  await f(AUTH, comToken("T"));
  await f("http://sb.test/auth/v1/token?grant_type=refresh_token", { method: "POST" });
  await f(AUTH, comToken("T"));
  await f("http://sb.test/auth/v1/logout?scope=local", comToken("T", "POST"));
  await f(AUTH, comToken("T"));
  assert.deepEqual(chamadas, [
    `GET ${AUTH}`,
    `PUT ${AUTH}`,
    `GET ${AUTH}`,
    "POST http://sb.test/auth/v1/token?grant_type=refresh_token",
    `GET ${AUTH}`,
    "POST http://sb.test/auth/v1/logout?scope=local",
    `GET ${AUTH}`,
  ]);
});

test("o resto (dados, outras rotas do Auth, getUser sem token) passa direto, sem guardar", async () => {
  const { base, chamadas } = falso();
  const f = fetchComUsuarioPorPedido(base, {});
  await f("http://sb.test/rest/v1/profiles?select=id", comToken("T"));
  await f("http://sb.test/rest/v1/profiles?select=id", comToken("T"));
  await f("http://sb.test/auth/v1/factors", comToken("T"));
  await f("http://sb.test/auth/v1/factors", comToken("T"));
  await f(AUTH, { method: "GET" });
  await f(AUTH, { method: "GET" });
  assert.equal(chamadas.length, 6);
});

test("o cliente único do servidor usa o fetch por pedido, com a chave do pedido (o cookieStore dele)", () => {
  const s = readFileSync(join(import.meta.dirname, "server.ts"), "utf8");
  assert.match(s, /import \{ fetchComUsuarioPorPedido \} from "\.\/usuario-por-pedido";/);
  assert.match(s, /global: \{ fetch: fetchComUsuarioPorPedido\(\(\.\.\.a\) => fetch\(\.\.\.a\), cookieStore\) \}/);
});
