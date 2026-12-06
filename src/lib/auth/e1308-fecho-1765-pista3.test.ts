/*
  E1308 — fecho da Pista 3 (ORDEM-DUET-1765, mordida do delta 6cf77dbd8). Duas fugas das travas do PR:
   E3 a gravação cai para a linha SEM caminho quando a coluna ainda não existe (deploy antes da 0383: 42703/PGRST204).
      O mutante que tira "caminho" da lista do recuo passava: o concluir_cadastro perdia-se inteiro nessa janela.
   E4 a volta pela Apple anota "apple" (está na lista da 0383); o mutante que anota sempre "google" passava.
  Executado: gravarEvento real com o admin trocado (harness da Pista 3); caminhoDaVoltaSocial real.
  Roda: node --test src/lib/auth/e1308-fecho-1765-pista3.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

register("./e1308-harness/loader.mjs", import.meta.url);
const { gravarEvento } = await import("../eventos/gravar.ts");
const { caminhoDaVoltaSocial } = await import("./entrada-social.ts");

const g = globalThis as unknown as { __e1308Admin?: unknown };

function adminSemColuna(codigo: string) {
  const tentativas: Record<string, unknown>[] = [];
  const gravadas: Record<string, unknown>[] = [];
  g.__e1308Admin = {
    from: (tabela: string) => {
      if (tabela === "profiles") {
        const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: { is_teste: false }, error: null }) };
        return q;
      }
      return {
        insert: async (linha: Record<string, unknown>) => {
          tentativas.push({ ...linha });
          if ("caminho" in linha) return { error: { code: codigo, message: "column caminho does not exist" } };
          gravadas.push({ ...linha });
          return { error: null };
        },
      };
    },
  };
  return { tentativas, gravadas };
}

for (const codigo of ["42703", "PGRST204"]) {
  test(`E3 — sem a coluna caminho (${codigo}), o concluir_cadastro grava-se na mesma, sem o caminho`, async () => {
    const r = adminSemColuna(codigo);
    const req = new Request("https://viva.invalid/auth/callback", { headers: { "user-agent": "x" } });
    await gravarEvento(req, { tipo: "concluir_cadastro", imovel_id: null, cidade_chave: null, plataforma: "web", caminho: "google" } as never, "u-nova");
    assert.equal(r.tentativas[0]?.caminho, "google", "primeiro tenta com o caminho");
    assert.equal(r.gravadas.length, 1, "uma linha gravada");
    assert.equal(r.gravadas[0].tipo, "concluir_cadastro");
    assert.equal(r.gravadas[0].usuario_id, "u-nova");
    assert.ok(!("caminho" in r.gravadas[0]));
  });
}

test("E4 — a volta anota o provedor de verdade: apple → apple, google → google, sem provedor → google", () => {
  assert.equal(caminhoDaVoltaSocial({ app_metadata: { provider: "apple" } } as never), "apple");
  assert.equal(caminhoDaVoltaSocial({ app_metadata: { provider: "google" } } as never), "google");
  assert.equal(caminhoDaVoltaSocial({ app_metadata: {} } as never), "google");
});

test("1766 — o aplicar da 0383: um lock_timeout só, o de 5 s, e nada o desfaz", async () => {
  const { readFileSync } = await import("node:fs");
  const ap = readFileSync(new URL("../../../supabase/producao/aplicar-0383.sql", import.meta.url), "utf8");
  assert.deepEqual(ap.match(/lock_timeout[^;]*;/g), ["lock_timeout = '5s';"]);
  assert.ok(!/\breset\b|statement_timeout\s*=\s*0/i.test(ap));
});
