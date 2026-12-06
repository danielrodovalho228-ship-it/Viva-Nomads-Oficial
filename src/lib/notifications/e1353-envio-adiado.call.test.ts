/*
  E1353 (ORDEM-DUET-2065 §1b) — o canal nos dois caminhos de envio e no envio adiado. A mordida da Pista 3 ao PR deixou
  dois fugitivos que a trava X1–X3 (só o envio imediato pela Expo) não via:
   • N3d — o aviso adiado para as 7h perde o canal do evento original e sai em "outros-avisos";
   • N3e — o envio pelo Firebase sai sempre em "outros-avisos".
  Esta trava corre o envio REAL (harness e1353-harness/loader.mjs) com um aparelho Expo e um aparelho Firebase na mesma
  pessoa, o banco falso e a rede simulada (exp.host, oauth2.googleapis.com e fcm.googleapis.com), e lê o canal no corpo
  de cada POST: channelId na Expo, message.android.notification.channel_id no Firebase.
   • X4 a tarefa dos adiados (enviarPushAdiados) com uma proposta recebida guardada → "decisoes" pela Expo e pelo Firebase;
   • X5 a mensagem nova imediata (processarPush) → "mensagens" pelos dois caminhos.
  A conta de serviço do Firebase é gerada aqui (par RSA novo a cada corrida); nenhuma credencial real, nenhuma rede real.
  Roda: node --test src/lib/notifications/e1353-envio-adiado.call.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { generateKeyPairSync, createVerify } from "node:crypto";

register("./e1353-harness/loader.mjs", import.meta.url);

const TOKEN_EXPO = "ExponentPushToken[e1353-adiado]";
const TOKEN_FCM = "fcm-e1353-aparelho-antigo";
const PROJETO = "e1353-projeto-de-teste";
const ACESSO = "acesso-falso-e1353";

// Conta de serviço gerada no próprio teste: a chave privada nasce aqui e morre com o processo.
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
process.env.FCM_SERVICE_ACCOUNT_JSON = JSON.stringify({
  client_email: "e1353@e1353-projeto-de-teste.iam.gserviceaccount.test",
  private_key: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  project_id: PROJETO,
});
delete process.env.EXPO_ACCESS_TOKEN;

type Envio = { via: "expo" | "fcm"; to: string; canal: unknown };
const envios: Envio[] = [];
const adiadosApagados: string[] = [];
let adiadosGuardados: { id: string; user_id: string; evento: string | null; titulo: string; corpo: string; url: string | null }[] = [];

/** O cliente admin falso: a pessoa tem um aparelho Expo e um Firebase, push ligado; push_adiados devolve o guardado. */
function cadeia(tabela: string) {
  const c: Record<string, unknown> = {};
  let apagando = false;
  for (const m of ["select", "in", "gt", "lte", "insert", "upsert", "order", "limit"]) c[m] = () => c;
  c.delete = () => ((apagando = true), c);
  c.eq = (coluna: string, valor: string) => {
    if (apagando && tabela === "push_adiados" && coluna === "id") adiadosApagados.push(valor);
    return c;
  };
  c.maybeSingle = async () => ({ data: null, error: null });
  const resultado = () =>
    apagando
      ? { data: null, error: null }
      : tabela === "push_tokens"
        ? { data: [{ token: TOKEN_EXPO }, { token: TOKEN_FCM }], error: null }
        : tabela === "push_adiados"
          ? { data: adiadosGuardados, error: null }
          : { data: null, error: null, count: 0 };
  c.then = (ok: (v: unknown) => unknown, erro?: (e: unknown) => unknown) => Promise.resolve(resultado()).then(ok, erro);
  return c;
}
const admin = {
  from: (tabela: string) => cadeia(tabela),
  auth: { admin: { getUserById: async () => ({ data: { user: { user_metadata: {} } }, error: null }) } },
};
(globalThis as Record<string, unknown>).__E1353 = { admin };

let assinaturaConferida = false;
globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
  const u = String(url);
  if (u === "https://exp.host/--/api/v2/push/send") {
    const lote = JSON.parse(String(init?.body)) as { to: string; channelId?: unknown }[];
    for (const m of lote) envios.push({ via: "expo", to: m.to, canal: m.channelId });
    return Response.json({ data: lote.map(() => ({ status: "ok" })) });
  }
  if (u === "https://oauth2.googleapis.com/token") {
    // O JWT vem assinado com a chave gerada acima: confere com a pública (prova que o caminho real assinou).
    const jwt = new URLSearchParams(String(init?.body)).get("assertion") ?? "";
    const [h, c, s] = jwt.split(".");
    assinaturaConferida = createVerify("RSA-SHA256").update(`${h}.${c}`).verify(publicKey, Buffer.from(s, "base64url"));
    return Response.json({ access_token: ACESSO, expires_in: 3600 });
  }
  if (u === `https://fcm.googleapis.com/v1/projects/${PROJETO}/messages:send`) {
    assert.equal(new Headers(init?.headers).get("authorization"), `Bearer ${ACESSO}`);
    const { message } = JSON.parse(String(init?.body)) as { message: { token: string; android?: { notification?: { channel_id?: unknown } } } };
    envios.push({ via: "fcm", to: message.token, canal: message.android?.notification?.channel_id });
    return Response.json({ name: "projects/x/messages/1" });
  }
  throw new Error(`rede inesperada: ${u}`);
}) as typeof fetch;

const { processarPush, enviarPushAdiados } = (await import("./push-servidor.ts")) as unknown as {
  processarPush: (p: { userId: string; event: string; title: string; body: string; url?: string; agora?: Date }) => Promise<unknown>;
  enviarPushAdiados: (a: unknown, agora?: Date) => Promise<{ enviados: number; pendentes: number }>;
};

/** Os envios desta rodada, ordenados por caminho (Expo antes de Firebase). */
function rodada(antes: number): Envio[] {
  return envios.slice(antes).sort((a, b) => a.via.localeCompare(b.via));
}

test("X4 a tarefa dos adiados com uma proposta recebida sai em \"decisoes\" pela Expo e pelo Firebase", async () => {
  adiadosGuardados = [{ id: "adiado-1", user_id: "u-1", evento: "proposta_recebida", titulo: "Nova proposta", corpo: "b", url: "/dashboard/propostas" }];
  const antes = envios.length;
  const r = await enviarPushAdiados(admin, new Date("2026-12-07T10:00:00Z"));
  assert.deepEqual(r, { enviados: 1, pendentes: 1 });
  assert.deepEqual(rodada(antes), [
    { via: "expo", to: TOKEN_EXPO, canal: "decisoes" },
    { via: "fcm", to: TOKEN_FCM, canal: "decisoes" },
  ]);
  assert.deepEqual(adiadosApagados, ["adiado-1"]);
  assert.equal(assinaturaConferida, true, "o JWT do Firebase foi assinado com a conta de serviço gerada no teste");
});

test("X5 a mensagem nova imediata sai em \"mensagens\" pelos dois caminhos", async () => {
  const antes = envios.length;
  // 15:00 em Brasília: fora do silêncio da noite, o push sai já.
  const r = await processarPush({ userId: "u-1", event: "new_message", title: "t", body: "b", url: "/dashboard/mensagens", agora: new Date("2026-12-06T18:00:00Z") });
  assert.deepEqual(r, { sent: 2 });
  assert.deepEqual(rodada(antes), [
    { via: "expo", to: TOKEN_EXPO, canal: "mensagens" },
    { via: "fcm", to: TOKEN_FCM, canal: "mensagens" },
  ]);
});
