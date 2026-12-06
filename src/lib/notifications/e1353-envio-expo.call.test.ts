/*
  E1353 (ORDEM-DUET-2027) — o canal chega ao corpo enviado à Expo. A mordida da Pista 3 à cabeça 55c97999a deixou dois
  fugitivos no envio pela Expo: N1 (a mensagem monta-se com o canal apagado → tudo em "outros-avisos") e N2 (a mensagem
  monta-se com um canal fixo de mensagens). A C3 testa a montagem sozinha e a C7 só lê a linha do Firebase.
  Esta trava corre o envio REAL (processarPush → sendPush → enviarExpo; harness e1353-harness/loader.mjs) com o banco
  falso e a rede simulada, e lê o channelId no corpo do POST ao exp.host:
   • X1 mensagem nova (new_message) → "mensagens";
   • X2 proposta recebida (proposta_recebida) → "decisoes";
   • X3 os dois na mesma corrida: cada envio leva o seu canal (nenhum canal fixo, nenhum canal apagado).
  Roda: node --test src/lib/notifications/e1353-envio-expo.call.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("./e1353-harness/loader.mjs", import.meta.url);

const TOKEN = "ExponentPushToken[e1353-teste]";
const enviosExpo: unknown[][] = [];

/** O cliente admin falso: um aparelho Expo por pessoa, push ligado, e o resto das escritas aceites sem efeito. */
function cadeia(resultado: unknown) {
  const c: Record<string, unknown> = {};
  for (const m of ["select", "eq", "in", "gt", "delete", "insert", "upsert", "order", "limit"]) c[m] = () => c;
  c.maybeSingle = async () => ({ data: null, error: null });
  c.then = (ok: (v: unknown) => unknown, erro?: (e: unknown) => unknown) => Promise.resolve(resultado).then(ok, erro);
  return c;
}
(globalThis as Record<string, unknown>).__E1353 = {
  admin: {
    from: (tabela: string) => cadeia(tabela === "push_tokens" ? { data: [{ token: TOKEN }], error: null } : { data: null, error: null, count: 0 }),
    auth: { admin: { getUserById: async () => ({ data: { user: { user_metadata: {} } }, error: null }) } },
  },
};
globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
  const u = String(url);
  if (u !== "https://exp.host/--/api/v2/push/send") throw new Error(`rede inesperada: ${u}`);
  const lote = JSON.parse(String(init?.body)) as unknown[];
  enviosExpo.push(lote);
  return Response.json({ data: lote.map(() => ({ status: "ok" })) });
}) as typeof fetch;

const { processarPush } = (await import("./push-servidor.ts")) as unknown as {
  processarPush: (p: { userId: string; event: string; title: string; body: string; url?: string; agora?: Date }) => Promise<unknown>;
};
// 15:00 em Brasília: fora do silêncio da noite, o push sai já.
const AGORA = new Date("2026-12-06T18:00:00Z");

async function canalEnviado(evento: string): Promise<string> {
  const antes = enviosExpo.length;
  const r = await processarPush({ userId: "u-1", event: evento, title: "t", body: "b", url: "/dashboard", agora: AGORA });
  assert.deepEqual(r, { sent: 1 }, `${evento}: saiu agora`);
  assert.equal(enviosExpo.length, antes + 1, `${evento}: um POST à Expo`);
  const lote = enviosExpo.at(-1) as { to: string; channelId?: string }[];
  assert.equal(lote.length, 1);
  assert.equal(lote[0].to, TOKEN);
  return String(lote[0].channelId);
}

test("X1 mensagem nova: o corpo enviado à Expo leva o canal \"mensagens\"", async () => {
  assert.equal(await canalEnviado("new_message"), "mensagens");
});

test("X2 proposta recebida: o corpo enviado à Expo leva o canal \"decisoes\"", async () => {
  assert.equal(await canalEnviado("proposta_recebida"), "decisoes");
});

test("X3 na mesma corrida, cada envio leva o seu canal (nem fixo, nem apagado)", async () => {
  const canais = [await canalEnviado("proposta_recebida"), await canalEnviado("new_message"), await canalEnviado("proposta_recebida")];
  assert.deepEqual(canais, ["decisoes", "mensagens", "decisoes"]);
});
