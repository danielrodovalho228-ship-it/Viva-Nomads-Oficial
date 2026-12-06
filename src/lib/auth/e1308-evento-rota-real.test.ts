/*
  E1308 — ORDEM-DUET-1762, dúvida 4: o concluir_cadastro do caminho Google, gravado pela ROTA REAL da volta
  (src/app/auth/callback/route.ts, com o harness da Pista 3: só as bordas trocadas). Os dois lados:
    G1 conta nova pelo Google (cadastro aberto) → UMA linha concluir_cadastro com caminho "google", da conta;
    G2 conta antiga que volta pelo Google → nenhuma linha;
    G3 conta recusada (cadastro fechado, nascida neste login) → nenhuma linha;
    G4 a gravação falhar nunca impede a entrada.
  O caminho do código (o navegador) está em e1308-ordem-1762.test.ts.
  Roda: node --test src/lib/auth/e1308-evento-rota-real.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

register("./e1308-harness/loader.mjs", import.meta.url);
const { GET } = await import("../../app/auth/callback/route.ts");

const g = globalThis as unknown as { __e1308Sessao?: unknown; __e1308Admin?: unknown; __e1308Fechado?: boolean };
const seg = (n: number) => new Date(Date.now() - n * 1000).toISOString();
const nascida = () => ({ id: "u-nova", created_at: seg(4), last_sign_in_at: seg(3), identities: [{ provider: "google" }], app_metadata: { provider: "google" }, user_metadata: { name: "Ana" } });
const antiga = () => ({ id: "u-antiga", created_at: seg(400 * 24 * 3600), last_sign_in_at: seg(1), identities: [{ provider: "google" }], app_metadata: { provider: "google" }, user_metadata: { name: "Ana" } });

function montar(user: Record<string, unknown>, fechado: boolean, opcoes: { insertFalha?: boolean } = {}) {
  const reg = { eventos: [] as Record<string, unknown>[], deleteUser: [] as string[] };
  g.__e1308Fechado = fechado;
  g.__e1308Sessao = {
    auth: {
      exchangeCodeForSession: async () => ({ error: null }),
      getUser: async () => ({ data: { user } }),
      updateUser: async () => ({ data: {}, error: null }),
      signOut: async () => ({ error: null }),
    },
    from: () => {
      const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: null, error: null }) };
      return q;
    },
  };
  g.__e1308Admin = {
    auth: { admin: { deleteUser: async (id: string) => (reg.deleteUser.push(id), { data: {}, error: null }) } },
    from: (tabela: string) => {
      if (tabela === "profiles") {
        const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: { is_teste: false }, error: null }) };
        return q;
      }
      assert.equal(tabela, "eventos");
      return {
        insert: async (linha: Record<string, unknown>) => {
          if (opcoes.insertFalha) throw new Error("banco fora");
          reg.eventos.push(linha);
          return { error: null };
        },
      };
    },
  };
  return reg;
}

const voltar = async () =>
  ((await GET(new Request("https://viva.invalid/auth/callback?code=abc&next=/dashboard"))) as unknown as { redirect: string }).redirect;

test("G1: conta nova pelo Google → uma linha concluir_cadastro, caminho google, da própria conta", async () => {
  const reg = montar(nascida(), false);
  assert.equal(await voltar(), "https://viva.invalid/auth/intencao?redirect=%2Fdashboard");
  assert.equal(reg.eventos.length, 1);
  const [e] = reg.eventos;
  assert.equal(e.tipo, "concluir_cadastro");
  assert.equal(e.caminho, "google");
  assert.equal(e.usuario_id, "u-nova");
  assert.equal(e.plataforma, "web");
  assert.equal(e.trafego, "real");
});

test("G2: conta antiga que volta pelo Google → nenhuma linha", async () => {
  const reg = montar(antiga(), false);
  assert.equal(await voltar(), "https://viva.invalid/dashboard");
  assert.deepEqual(reg.eventos, []);
});

test("G3: conta recusada (cadastro fechado, nascida neste login) → nenhuma linha", async () => {
  const reg = montar(nascida(), true);
  assert.match(await voltar(), /social=sem-conta/);
  assert.deepEqual(reg.eventos, []);
});

test("G4: a gravação do evento falhar nunca impede a entrada", async () => {
  const reg = montar(nascida(), false, { insertFalha: true });
  assert.equal(await voltar(), "https://viva.invalid/auth/intencao?redirect=%2Fdashboard");
  assert.deepEqual(reg.eventos, []);
});
