/*
  Segurança F1 (estado e sessões), parte a — "Fechar as outras sessões": encerra a sessão em todos os OUTROS aparelhos e
  mantém este. O Supabase faz isso com signOut({ scope: "others" }). Os tokens de push dos outros aparelhos saem antes
  (um celular perdido deixa de receber as notificações); o deste aparelho fica.
  Roda: node --test --experimental-strip-types src/lib/sessao/seguranca-f1-fechar-outras.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ESCOPO_FECHAR_OUTRAS, ESCOPO_SAIR_DE_TODOS, TEXTO_FECHAR_OUTRAS } from "./escopo-saida.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

test("S1-1 o escopo de fechar as outras é 'others' — nunca global, nunca local", () => {
  assert.equal(ESCOPO_FECHAR_OUTRAS, "others");
  assert.notEqual(ESCOPO_FECHAR_OUTRAS, ESCOPO_SAIR_DE_TODOS);
});

test("S1-2 o texto diz a verdade: este aparelho continua com a sessão aberta", () => {
  assert.equal(TEXTO_FECHAR_OUTRAS.titulo, "Fechar as outras sessões");
  assert.match(TEXTO_FECHAR_OUTRAS.explicacao, /este aparelho continua/i);
  assert.match(TEXTO_FECHAR_OUTRAS.aviso, /\?$/);
  assert.ok(TEXTO_FECHAR_OUTRAS.feito.length > 0);
  assert.ok(TEXTO_FECHAR_OUTRAS.erro.length > 0);
});

test("S1-3 os tokens de push: saem os dos outros aparelhos, fica o deste", () => {
  const p = ler("src/lib/data/push-actions.ts");
  const f = p.slice(p.indexOf("export async function removerPushTokensDosOutros"));
  assert.ok(f.length > 0 && p.includes("export async function removerPushTokensDosOutros("));
  assert.match(f, /\.delete\(\)\s*\.eq\("user_id", user\.id\)/);
  assert.match(f, /\.neq\("token", tokenDeste\)/);
  // Sem token deste aparelho (navegador sem push), saem todos os do usuário: nenhum fica por engano.
  assert.match(f, /if \(tokenDeste\) q = q\.neq\("token", tokenDeste\);/);
});

test("S1-4 a seção em Conta › Segurança: confirma na página, apaga os pushes dos outros ANTES e fecha com scope others", () => {
  const s = ler("src/components/account/conta-secoes.tsx");
  const corpo = s.slice(s.indexOf("export function FecharOutrasSessoes"));
  assert.ok(s.includes("export function FecharOutrasSessoes()"));
  assert.match(corpo, /<ConfirmarNaPagina[\s\S]*?testid="fechar-outras"/);
  // Cura da Pista 3 (#4714): a ordem (push dos outros antes do signOut "others") e o resultado passaram para
  // fecharOutrasSessoes, provados com dependências falsas em fechar-outras.test.ts (FO-1 a FO-5). Aqui, a ligação.
  assert.match(corpo, /await fecharOutrasSessoes\(\{/);
  assert.match(corpo, /removerDosOutros: removerPushTokensDosOutros/);
  // Este aparelho NÃO sai: nada de signOut da store nem de ir para as boas-vindas.
  const fim = corpo.indexOf("\n}\n");
  const fn = corpo.slice(0, fim);
  assert.doesNotMatch(fn, /router\.replace|useAuthStore|removeItem\("vn-push-token"\)/);
  assert.match(fn, /data-testid="fechar-outras-feito"/);
  assert.match(ler("src/app/(dashboard)/dashboard/conta/seguranca/page.tsx"), /<FecharOutrasSessoes \/>/);
});
