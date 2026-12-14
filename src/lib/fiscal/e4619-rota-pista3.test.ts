/*
  Pista 3, mordida do #4619: a rota /api/cron/documentos-pagamentos corrida de verdade (os testes do PR só a liam como
  texto). Prende: sem CRON_SECRET a rota recusa (503) — sem a guarda, o cabeçalho "Bearer undefined" passava; o
  `?agora=` só vale no laboratório (integrações simuladas) e só com data legível; o 500 quando a verificação falha.
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

register("./e4619-harness/loader.mjs", import.meta.url);
const g = globalThis as unknown as { __e4619: { admin: unknown; simuladas: boolean; resultado: unknown; chamadas?: Date[] } };
g.__e4619 = { admin: {}, simuladas: false, resultado: { ok: true, encontrados: 0, emitidos: 0, semDocumento: 0 } };
const { GET } = await import("../../app/api/cron/documentos-pagamentos/route.ts");
const pedido = (url: string, auth?: string) => new Request(url, { headers: auth ? { authorization: auth } : {} });
const URL_ = "https://x.test/api/cron/documentos-pagamentos";
type R = { status: number; body: unknown };

test("P3-R1 sem CRON_SECRET a rota recusa, mesmo com 'Bearer undefined'", async () => {
  delete process.env.CRON_SECRET;
  g.__e4619.chamadas = [];
  const r = (await GET(pedido(URL_, "Bearer undefined"))) as unknown as R;
  assert.equal(r.status, 503);
  assert.equal(g.__e4619.chamadas.length, 0);
});

test("P3-R2 o ?agora= só vale no laboratório e só com data legível", async () => {
  process.env.CRON_SECRET = "s3";
  const perto = (d: Date) => Math.abs(d.getTime() - Date.now()) < 60_000;
  g.__e4619.chamadas = [];
  g.__e4619.simuladas = false;
  assert.equal(((await GET(pedido(`${URL_}?agora=2030-01-01T00:00:00Z`, "Bearer s3"))) as unknown as R).status, 200);
  assert.ok(perto(g.__e4619.chamadas[0]), "fora do laboratório, o agora é o de agora");
  g.__e4619.simuladas = true;
  await GET(pedido(`${URL_}?agora=lixo`, "Bearer s3"));
  assert.ok(perto(g.__e4619.chamadas[1]), "data ilegível: o agora é o de agora");
  await GET(pedido(`${URL_}?agora=2030-01-01T00:00:00Z`, "Bearer s3"));
  assert.equal(g.__e4619.chamadas[2].toISOString(), "2030-01-01T00:00:00.000Z", "no laboratório, a data pedida");
  g.__e4619.simuladas = false;
});

test("P3-R3 verificação que falha → 500 com as contagens; chave errada → 401", async () => {
  process.env.CRON_SECRET = "s3";
  g.__e4619.resultado = { ok: false, encontrados: 3, emitidos: 1, semDocumento: 2 };
  const r = (await GET(pedido(URL_, "Bearer s3"))) as unknown as R;
  assert.equal(r.status, 500);
  assert.deepEqual(r.body, g.__e4619.resultado);
  assert.equal(((await GET(pedido(URL_, "Bearer outro"))) as unknown as R).status, 401);
  g.__e4619.resultado = { ok: true, encontrados: 0, emitidos: 0, semDocumento: 0 };
});
