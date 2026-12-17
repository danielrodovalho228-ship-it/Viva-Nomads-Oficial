/*
  §28/§29 (desempenho do morador, camada de dados das Mensagens) — as fotos da lista de conversas numa ação só.
  Roda: node --test --experimental-strip-types src/lib/data/fotos-das-conversas.test.ts

  Medido no laboratório (17/12): a tela de Mensagens pedia a foto de cada conversa com uma ação do servidor
  (getAvatarUrl). O Next despacha as ações uma de cada vez por cliente (docs: server-actions › Sequential dispatch),
  então N conversas eram N idas e voltas em fila, cada uma com a sua confirmação de sessão. Agora é uma ação para a
  lista toda, que confirma a sessão uma vez e resolve as fotos em paralelo, com a MESMA regra (podeVerAvatar).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const RAIZ = join(import.meta.dirname, "..", "..", "..");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const trecho = (s: string, de: string) => {
  const i = s.indexOf(de);
  assert.ok(i >= 0, `não achei: ${de}`);
  const j = s.indexOf("\nexport ", i + 1);
  return s.slice(i, j < 0 ? undefined : j);
};

test("a lista de Mensagens pede as fotos numa ação só, não uma por conversa", () => {
  const c = ler("src/app/(dashboard)/dashboard/mensagens/messages-client.tsx");
  assert.doesNotMatch(c, /getAvatarUrl/);
  assert.match(c, /import \{ fotosDasConversas \} from "@\/lib\/data\/avatar-actions";/);
  assert.match(c, /await fotosDasConversas\(\s*conversations\s*\.filter\(\(c\) => c\.otherId\)/);
  // Sem conexão, fica sem foto (a inicial aparece) — como antes.
  assert.match(c, /\.catch\(\(\) => \(\{\}\) as Record<string, string \| null>\)/);
});

test("a ação da lista: uma confirmação de sessão, a mesma regra da foto avulsa, em paralelo, com teto", () => {
  const a = ler("src/lib/data/avatar-actions.ts");
  const lista = trecho(a, "export async function fotosDasConversas(");
  assert.equal((lista.match(/auth\.getUser\(\)/g) ?? []).length, 1);
  assert.match(lista, /\.slice\(0, MAX_FOTOS_DA_LISTA\)/);
  assert.match(lista, /Promise\.all\(/);
  assert.match(lista, /urlDoAvatar\(supabase, quem, i\.targetId, i\.propertyId\)\.catch\(\(\) => null\)/);
  assert.match(a, /const MAX_FOTOS_DA_LISTA = 200;/);
  // A foto avulsa segue existindo e usa a mesma regra.
  const avulsa = trecho(a, "export async function getAvatarUrl(");
  assert.match(avulsa, /return \{ url: await urlDoAvatar\(supabase, quem, targetId, propertyId\) \};/);
  // A regra: eu mesmo, admin, dono do imóvel do contexto (pública), morador só com relação aceita.
  const regra = a.slice(a.indexOf("async function urlDoAvatar("), a.indexOf("export async function getAvatarUrl("));
  assert.match(regra, /podeVerAvatar\(\{/);
  assert.match(regra, /relacaoAceitaEntreServidor\(quem\.id, targetId\)/);
  assert.match(regra, /if \(prop\?\.owner_id === targetId\) targetPapel = "owner";/);
});

test("o admin é perguntado uma vez por lista (não uma vez por foto)", () => {
  const a = ler("src/lib/data/avatar-actions.ts");
  const quem = a.slice(a.indexOf("async function quemVe("), a.indexOf("async function urlDoAvatar("));
  assert.match(quem, /supabase\.rpc\("is_admin"\)/);
  const regra = a.slice(a.indexOf("async function urlDoAvatar("), a.indexOf("export async function getAvatarUrl("));
  assert.doesNotMatch(regra, /is_admin/);
});
