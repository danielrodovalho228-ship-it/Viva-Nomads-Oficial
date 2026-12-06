/*
  E1271 PR 3 (primeira peça) — a caixa simulada no Storage (ESPEC-E1271 v2, P3.4, D5). Sem LAB_OUTBOX e com a
  simulação ligada, registrarSimulado grava um JSON por envio no bucket privado lab-caixa (o site de testes na Vercel
  não tem disco). Com LAB_OUTBOX (o laboratório) continua a escrever no ficheiro. Em produção não faz nada.
    V7  a caixa no Storage sem LAB_OUTBOX: grava;
    V8  em produção (e sem a simulação): nada.
  Roda: node --test src/lib/e1271-caixa-simulada.test.ts
*/
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { registrarSimulado, caixaSimulada, BUCKET_CAIXA } from "./integracoes.ts";

const ENV = { s: process.env.INTEGRACOES_SIMULADAS, v: process.env.VERCEL_ENV, o: process.env.LAB_OUTBOX };
const original = caixaSimulada.gravar;
afterEach(() => {
  for (const [k, v] of [["INTEGRACOES_SIMULADAS", ENV.s], ["VERCEL_ENV", ENV.v], ["LAB_OUTBOX", ENV.o]] as const) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  caixaSimulada.gravar = original;
});
const gravados: { caminho: string; corpo: Record<string, unknown> }[] = [];
const espiao = async (caminho: string, corpo: string) => {
  gravados.push({ caminho, corpo: JSON.parse(corpo) });
};

test("V7 — com a simulação e sem LAB_OUTBOX: um JSON por envio no bucket privado lab-caixa", async () => {
  gravados.length = 0;
  caixaSimulada.gravar = espiao;
  process.env.INTEGRACOES_SIMULADAS = "on";
  process.env.VERCEL_ENV = "preview";
  delete process.env.LAB_OUTBOX;
  await registrarSimulado("email", { para: "ana.lima@teste.vivanomads.test", assunto: "Seu código" });
  await registrarSimulado("whatsapp", { tamanho: 12 });
  assert.equal(BUCKET_CAIXA, "lab-caixa");
  assert.equal(gravados.length, 2);
  assert.match(gravados[0].caminho, /^email\/\d{4}-\d{2}-\d{2}T[\d:.]+Z-[a-z0-9]+\.json$/);
  assert.deepEqual({ ...gravados[0].corpo, em: undefined }, { servico: "email", em: undefined, para: "ana.lima@teste.vivanomads.test", assunto: "Seu código" });
  assert.notEqual(gravados[0].caminho, gravados[1].caminho);
});

test("V7 — com LAB_OUTBOX (o laboratório) continua o ficheiro, e o Storage não é tocado", async () => {
  gravados.length = 0;
  caixaSimulada.gravar = espiao;
  process.env.INTEGRACOES_SIMULADAS = "on";
  delete process.env.VERCEL_ENV;
  const arq = join(mkdtempSync(join(tmpdir(), "caixa-")), "outbox.jsonl");
  process.env.LAB_OUTBOX = arq;
  await registrarSimulado("email", { para: "x@lab.vivanomads.test" });
  assert.equal(gravados.length, 0);
  assert.match(readFileSync(arq, "utf8"), /"servico":"email"/);
});

test("V8 — em produção, ou sem a simulação, nada é gravado", async () => {
  gravados.length = 0;
  caixaSimulada.gravar = espiao;
  delete process.env.LAB_OUTBOX;
  process.env.INTEGRACOES_SIMULADAS = "on";
  process.env.VERCEL_ENV = "production";
  await registrarSimulado("email", { para: "x" });
  process.env.INTEGRACOES_SIMULADAS = "off";
  process.env.VERCEL_ENV = "preview";
  await registrarSimulado("email", { para: "x" });
  assert.equal(gravados.length, 0);
});

test("uma falha do Storage nunca rebenta quem envia (o envio simulado não pode derrubar o fluxo)", async () => {
  caixaSimulada.gravar = async () => {
    throw new Error("storage em baixo");
  };
  process.env.INTEGRACOES_SIMULADAS = "on";
  process.env.VERCEL_ENV = "preview";
  delete process.env.LAB_OUTBOX;
  await registrarSimulado("email", { para: "x" });
});
