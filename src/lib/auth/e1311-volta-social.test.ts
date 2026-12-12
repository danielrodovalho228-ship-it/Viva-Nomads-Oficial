/*
  E1311 — correção do coordenador (ORDEM-DUET-1791, ponto 1): o caminho do Google não perde o destino.
  O botão social manda ao provedor o regresso /auth/callback COM o destino seguro (safeInternalPath do ?redirect) em
  `next`; a rota da volta já o usa. Estas travas correm a rota REAL (e1308-harness) com o endereço que o botão monta:
   V1 vindo do "Pedir credenciamento" (redirect=/dashboard/parceiro/avaliacao) e entrando pelo Google → cai no pedido;
   V2 com um destino de fora (//outro-site, https://outro-site) → não cai lá (fica no destino de sempre);
   V3 sem redirect, o regresso é o de hoje (sem next);
   V4 a página monta o redirectTo por esta função, a partir do ?redirect da própria página.
  Roda: node --test src/lib/auth/e1311-volta-social.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { enderecoDaVoltaSocial } from "./entrada-social.ts";
import { DESTINO_PEDIR_AJUDA } from "../anuncio/pedir-ajuda.ts";

register("./e1308-harness/loader.mjs", import.meta.url);
const { GET } = await import("../../app/auth/callback/route.ts");

const g = globalThis as unknown as { __e1308Sessao?: unknown; __e1308Admin?: unknown; __e1308Fechado?: boolean };
const SITE = "https://viva.invalid";
const seg = (n: number) => new Date(Date.now() - n * 1000).toISOString();

/** Uma conta antiga que entra pelo Google (cadastro aberto ou fechado, tanto faz: não é nova). */
function montar() {
  g.__e1308Fechado = false;
  g.__e1308Sessao = {
    auth: {
      exchangeCodeForSession: async () => ({ error: null }),
      getUser: async () => ({
        data: { user: { id: "u-antiga", created_at: seg(400 * 24 * 3600), last_sign_in_at: seg(1), identities: [{ provider: "google" }], user_metadata: {} } },
      }),
      updateUser: async () => ({ data: {}, error: null }),
      signOut: async () => ({ error: null }),
    },
    from: () => {
      const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: null, error: null }) };
      return q;
    },
  };
  g.__e1308Admin = { auth: { admin: { deleteUser: async () => ({ data: {}, error: null }) } } };
}

/** O provedor devolve ao redirectTo com ?code=…; a rota real decide para onde vai. */
async function voltarPor(redirectTo: string): Promise<string> {
  montar();
  const u = new URL(redirectTo);
  u.searchParams.set("code", "abc");
  const r = (await GET(new Request(u.toString()))) as unknown as { redirect: string };
  return r.redirect;
}

test("V1 — vindo do credenciamento e entrando pelo Google, cai no pedido de credenciamento", async () => {
  const volta = enderecoDaVoltaSocial(SITE, "/dashboard/parceiro/avaliacao");
  assert.equal(volta, `${SITE}/auth/callback?next=%2Fdashboard%2Fparceiro%2Favaliacao`);
  assert.equal(await voltarPor(volta), `${SITE}/dashboard/parceiro/avaliacao`);
  // e o "Pedir ajuda para publicar" leva o ?ajuda=1 até ao formulário
  const ajuda = enderecoDaVoltaSocial(SITE, DESTINO_PEDIR_AJUDA);
  assert.equal(await voltarPor(ajuda), `${SITE}${DESTINO_PEDIR_AJUDA}`);
});

test("V2 — um destino de fora nunca é o destino da volta", async () => {
  for (const fora of ["//outro-site", "//outro-site/x", "https://outro-site", "/\\outro-site", "javascript:alert(1)"]) {
    const volta = enderecoDaVoltaSocial(SITE, fora);
    assert.ok(volta.startsWith(`${SITE}/auth/callback`), fora);
    assert.equal(new URL(volta).searchParams.get("next"), "/dashboard", `o próprio endereço só leva caminho interno: ${fora}`);
    const destino = await voltarPor(volta);
    assert.equal(new URL(destino).origin, SITE, fora);
    assert.equal(destino, `${SITE}/dashboard`, fora);
  }
});

test("V3 — sem redirect, o regresso é o de hoje (sem next) e cai no destino de sempre", async () => {
  for (const nada of [null, undefined, ""]) assert.equal(enderecoDaVoltaSocial(SITE, nada), `${SITE}/auth/callback`);
  assert.equal(await voltarPor(enderecoDaVoltaSocial(SITE, null)), `${SITE}/dashboard`);
});

test("V4 — a página monta o regresso do Google por enderecoDaVoltaSocial, com o ?redirect da própria página", () => {
  const p = fonteSemComentarios(readFileSync("src/app/auth/page.tsx", "utf8"));
  assert.match(
    p,
    // ASSERÇÃO ALTERADA (E1429): o pedido passou a ser montado por pedidoOAuthDaWeb (o mesmo objeto, provedor e volta),
    // provado em src/components/auth/e1429-botao-apple.render.test.ts; o regresso continua por enderecoDaVoltaSocial.
    /signInWithOAuth\(pedidoOAuthDaWeb\(provedor, enderecoDaVoltaSocial\(SITE_URL, new URLSearchParams\(window\.location\.search\)\.get\("redirect"\)\)\)\)/,
  );
  assert.doesNotMatch(p, /redirectTo: `\$\{SITE_URL\}\/auth\/callback`/, "o regresso sem destino saiu");
});
