/*
  E1308 — ORDEM-DUET-1766 (os três acertos do coordenador sobre a 0383):
    K1 o navegador só manda "codigo": na rota pública (/api/evento, a rota REAL com o harness da Pista 3), um caminho
       "google" ou "apple" grava-se SEM caminho; "google" e "apple" só nascem no servidor, na volta do provedor;
    K2 o aplicar da 0383 com set local lock_timeout = '5s', como a 0380 e os rollbacks;
    K3 os botões sociais só aparecem depois de se saber se é o aplicativo: o PRIMEIRO desenho (o do servidor e da
       hidratação) não tem botão nenhum, com as duas flags ligadas;
    K4 dúvida 1: o ramo do aplicativo em handleSocial fica, com o comentário de que está desligado até à fase do app.
  Roda: node --test src/lib/auth/e1308-ordem-1766.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToString } from "react-dom/server";

register("./e1308-harness/loader.mjs", import.meta.url);
const { POST } = await import("../../app/api/evento/route.ts");
const { validarEvento } = await import("../eventos/eventos.ts");
const { provedoresSociais } = await import("./provedores-sociais.ts");
const { useModoApp } = await import("../use-native.ts");

const g = globalThis as unknown as { __e1308Sessao?: unknown; __e1308Admin?: unknown };
const ler = (rel: string) => readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8");

function montar() {
  const linhas: Record<string, unknown>[] = [];
  g.__e1308Sessao = { auth: { getUser: async () => ({ data: { user: null } }) } };
  g.__e1308Admin = {
    rpc: async () => ({ data: true, error: null }),
    from: (tabela: string) => {
      assert.equal(tabela, "eventos");
      return { insert: async (l: Record<string, unknown>) => (linhas.push(l), { error: null }) };
    },
  };
  return linhas;
}
const enviar = (corpo: unknown) =>
  POST(new Request("https://viva.invalid/api/evento", { method: "POST", body: JSON.stringify(corpo), headers: { "content-type": "application/json" } }));

test("K1 — rota pública: \"google\" enviado pelo navegador grava-se SEM caminho", async () => {
  const linhas = montar();
  const r = await enviar({ tipo: "concluir_cadastro", caminho: "google" });
  assert.equal(r.status, 204);
  assert.equal(linhas.length, 1, "o evento grava-se");
  assert.equal(linhas[0].tipo, "concluir_cadastro");
  assert.ok(!("caminho" in linhas[0]) || linhas[0].caminho == null, `caminho: ${String(linhas[0].caminho)}`);
});

test("K1 — rota pública: \"apple\" também sem caminho; \"codigo\" com caminho", async () => {
  let linhas = montar();
  await enviar({ tipo: "concluir_cadastro", caminho: "apple" });
  assert.ok(linhas.length === 1 && linhas[0].caminho == null);
  linhas = montar();
  await enviar({ tipo: "concluir_cadastro", caminho: "codigo" });
  assert.equal(linhas.length, 1);
  assert.equal(linhas[0].caminho, "codigo");
});

test("K1 — a validação do navegador: só \"codigo\"", () => {
  assert.equal(validarEvento({ tipo: "concluir_cadastro", caminho: "codigo" }, "")?.caminho, "codigo");
  assert.equal(validarEvento({ tipo: "concluir_cadastro", caminho: "google" }, "")?.caminho, null);
  assert.equal(validarEvento({ tipo: "concluir_cadastro", caminho: "apple" }, "")?.caminho, null);
});

test("K2 — o aplicar da 0383 com o lock_timeout de 5 s, logo a seguir ao begin", () => {
  assert.match(ler("supabase/producao/aplicar-0383.sql"), /\nbegin;\nset local lock_timeout = '5s';\n/);
});

test("K3 — o primeiro desenho (servidor e hidratação) não tem botão social, com as duas flags ligadas", () => {
  function Sonda() {
    const lista = provedoresSociais({ google: true, apple: true, noApp: useModoApp() });
    return createElement("div", null, lista.length ? lista.map((p: string) => `botao-${p}`).join(",") : "sem-botoes");
  }
  assert.match(renderToString(createElement(Sonda)), /sem-botoes/);
  assert.deepEqual(provedoresSociais({ google: true, apple: true, noApp: null }), [], "ainda não se sabe: nenhum");
  assert.deepEqual(provedoresSociais({ google: true, apple: true, noApp: false }), ["apple", "google"], "web sabida: os dois");
  const pagina = ler("src/app/auth/page.tsx");
  assert.match(pagina, /const modoApp = useModoApp\(\);/);
  assert.match(pagina, /const sociais = provedoresSociais\(\{ google: LOGIN_GOOGLE_ATIVO, apple: LOGIN_APPLE_ATIVO, noApp: modoApp \}\);/);
});

test("K4 — o ramo do aplicativo em handleSocial fica, desligado até à fase do app", () => {
  const pagina = ler("src/app/auth/page.tsx");
  assert.match(pagina, /\/\/ Ramo do aplicativo: DESLIGADO até à fase do app/);
  assert.match(pagina, /fetch\("\/api\/app\/login-social"/, "o ramo continua lá");
});
