/*
  Cura da Pista 3 no #4714 (Segurança F1a): o clique de "Fechar as outras sessões" sai para uma função testável com
  dependências falsas. Garantias: o token deste aparelho chega ao servidor (este aparelho fica com as notificações);
  os tokens dos outros saem ANTES do signOut, que vai com scope "others"; um signOut falhado dá "erro", nunca "feito";
  uma falha a remover os tokens não impede o signOut.
  Roda: node --test --experimental-strip-types src/lib/sessao/fechar-outras.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fecharOutrasSessoes, type DepsFecharOutras } from "./fechar-outras.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

/** Dependências falsas que registam a ordem das chamadas. */
function falsas(o: { token?: string | null | (() => never); removerFalha?: boolean; signOutErro?: unknown; signOutLanca?: boolean } = {}) {
  const chamadas: string[] = [];
  const recebido: { token?: string | null; escopo?: string } = {};
  const deps: DepsFecharOutras = {
    tokenDeste: () => {
      const t = o.token;
      if (typeof t === "function") return t();
      return t === undefined ? "tok-deste" : t;
    },
    removerDosOutros: async (token) => {
      chamadas.push("remover");
      recebido.token = token;
      if (o.removerFalha) throw new Error("rede");
    },
    signOut: async ({ scope }) => {
      chamadas.push("signOut");
      recebido.escopo = scope;
      if (o.signOutLanca) throw new Error("rede");
      return { error: o.signOutErro ?? null };
    },
  };
  return { deps, chamadas, recebido };
}

test("FO-1 passa ao servidor o token deste aparelho; null só quando não há token", async () => {
  const a = falsas({ token: "tok-deste" });
  assert.equal(await fecharOutrasSessoes(a.deps), "feito");
  assert.equal(a.recebido.token, "tok-deste");
  const b = falsas({ token: null });
  await fecharOutrasSessoes(b.deps);
  assert.equal(b.recebido.token, null);
  const c = falsas({ token: "" });
  await fecharOutrasSessoes(c.deps);
  assert.equal(c.recebido.token, null);
  // Sem acesso ao armazenamento (navegador fechado a isso): segue sem o token.
  const d = falsas({ token: () => { throw new Error("SecurityError"); } });
  assert.equal(await fecharOutrasSessoes(d.deps), "feito");
  assert.equal(d.recebido.token, null);
});

test("FO-2 os tokens dos outros saem ANTES do signOut, e o signOut vai com scope others", async () => {
  const a = falsas();
  await fecharOutrasSessoes(a.deps);
  assert.deepEqual(a.chamadas, ["remover", "signOut"]);
  assert.equal(a.recebido.escopo, "others");
});

test("FO-3 signOut com { error } → 'erro', nunca 'feito' (a garantia falsa do mutante A7)", async () => {
  const a = falsas({ signOutErro: { message: "falhou" } });
  assert.equal(await fecharOutrasSessoes(a.deps), "erro");
  const b = falsas({ signOutLanca: true });
  assert.equal(await fecharOutrasSessoes(b.deps), "erro");
});

test("FO-4 uma falha a remover os tokens não impede o signOut", async () => {
  const a = falsas({ removerFalha: true });
  assert.equal(await fecharOutrasSessoes(a.deps), "feito");
  assert.deepEqual(a.chamadas, ["remover", "signOut"]);
});

test("FO-5 a tela só desenha o resultado: liga o token deste aparelho, a ação dos tokens e o signOut 'others'", () => {
  const s = ler("src/components/account/conta-secoes.tsx");
  const corpo = s.slice(s.indexOf("export function FecharOutrasSessoes"));
  const fn = corpo.slice(0, corpo.indexOf("\n}\n"));
  assert.match(fn, /await fecharOutrasSessoes\(\{/);
  assert.match(fn, /tokenDeste: \(\) => localStorage\.getItem\("vn-push-token"\)/);
  assert.match(fn, /removerDosOutros: removerPushTokensDosOutros/);
  assert.match(fn, /signOut: \(o\) => supabase\.auth\.signOut\(o\)/);
  assert.match(fn, /if \(r === "erro"\) \{\s*setErro\(TEXTO_FECHAR_OUTRAS\.erro\);\s*return;\s*\}\s*setFeito\(true\);/);
});
