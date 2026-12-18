/*
  §28 (#4855), mordida da Pista 3 — o que os testes do PR ainda não prendiam:
    • o cache do getUser só vale para GET /auth/v1/user EXATO (não /auth/v1/user/…), e esquecer um token não apaga os outros;
    • cada cartão e a ficha do pet mostram só o que é DESTA conversa (nunca o lote/leitura de outra — a lição do t270);
    • a regra da foto (urlDoAvatar), agora usada também pela lista inteira, continua fail-closed.
  Roda: node --test --experimental-strip-types src/lib/mensagens/e4855-lote-sem-residuo-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fetchComUsuarioPorPedido } from "../supabase/usuario-por-pedido.ts";

const RAIZ = join(import.meta.dirname, "..", "..", "..");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const AUTH = "http://sb.test/auth/v1/user";
const comToken = (t: string): RequestInit => ({ method: "GET", headers: { Authorization: `Bearer ${t}` } });

function falso(status: (n: number) => number = () => 200) {
  const chamadas: string[] = [];
  const base = (async (input: RequestInfo | URL) => {
    chamadas.push(String(input));
    return new Response(JSON.stringify({ n: chamadas.length }), { status: status(chamadas.length) });
  }) as typeof fetch;
  return { base, chamadas };
}

test("P3-1: GET /auth/v1/user/<algo> não é o getUser: não usa nem ocupa o cache dele", async () => {
  const { base, chamadas } = falso();
  const f = fetchComUsuarioPorPedido(base, {});
  await f(AUTH, comToken("T"));
  const outra = await f(`${AUTH}/identities`, comToken("T"));
  assert.deepEqual(await outra.json(), { n: 2 }, "a outra rota foi ao Auth, não recebeu o getUser guardado");
  await f(AUTH, comToken("T"));
  assert.equal(chamadas.length, 3);
});

test("P3-2: uma falha com um token não apaga o que outro token guardou no mesmo pedido", async () => {
  const { base, chamadas } = falso((n) => (n === 2 ? 503 : 200));
  const f = fetchComUsuarioPorPedido(base, {});
  await f(AUTH, comToken("A"));
  assert.equal((await f(AUTH, comToken("B"))).status, 503);
  await f(AUTH, comToken("A"));
  assert.equal(chamadas.length, 2, "A continuou guardado");
});

test("P3-3: cada cartão e a ficha mostram só o que é DESTA conversa", () => {
  const c = ler("src/app/(dashboard)/dashboard/mensagens/messages-client.tsx");
  assert.match(c, /const loteDaConversa = lote && lote\.chave === chaveLote \? lote\.valor : null;/);
  assert.match(c, /const visita = valorDoCartao\(carregada, inicial, chave\);/);
  assert.match(ler("src/components/vistoria/avaliacao-na-conversa.tsx"), /const a = valorDoCartao\(carregada, inicial, propertyId\);/);
  assert.match(ler("src/components/mensagens/cartoes-conversa.tsx"), /const carregado = chave \? \{ chave, dados: valorDoCartao\(lido, inicial, chave\) \} : null;/);
});

test("P3-4: a regra da foto (avulsa e da lista) segue fail-closed", () => {
  const a = ler("src/lib/data/avatar-actions.ts");
  const i = a.indexOf("async function urlDoAvatar(");
  assert.ok(i >= 0);
  const regra = a.slice(i, a.indexOf("\nexport ", i));
  assert.match(regra, /^async function urlDoAvatar\([^)]*\): Promise<string \| null> \{\n  if \(!targetId \|\| !UUID_RE\.test\(targetId\)\) return null;/);
  assert.match(regra, /if \(targetPapel === "tenant" && quem\.id\) \{/);
  assert.match(regra, /viewerIsAdmin: quem\.admin,/);
  assert.match(regra, /\n  if \(!pode\) return null;\n/);
  assert.match(a, /return \{ id: viewerId, admin: isAdm === true \};/);
});
