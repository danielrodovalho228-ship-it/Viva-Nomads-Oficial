/*
  E1429 — "Continuar com a Apple" na página de entrar (/auth), só em produção. O botão, a flag
  (NEXT_PUBLIC_LOGIN_APPLE_ATIVO) e a guarda do site de testes já existiam (LOGIN-APPLE, E1311, E1271 O1); estas travas
  correm no CI sem precisar de um build com a flag, e provam os três lados pedidos:
    P1 produção (Google e Apple ligados, na web): o BlocoSocial REAL desenha "Continuar com a Apple" (o botão preto,
       data-testid login-apple) logo depois do Google, antes do "ou";
    P2 o clique no botão da Apple escolhe o provedor "apple" (e o do Google, "google"), e a página leva essa escolha ao
       Supabase: signInWithOAuth(pedidoOAuthDaWeb(provedor, volta)) → { provider: "apple", options.redirectTo };
    P3 a página só deixa entrar pelo provedor com a flag dele ligada (provedorLigado), e a flag da Apple lê a variável
       NEXT_PUBLIC_LOGIN_APPLE_ATIVO === "on";
    P4 ambiente de testes: a flag da Apple desligada → nenhum botão, nenhum texto da Apple; e o build do site de testes
       com a Apple ligada é recusado (next.config, O1), enquanto o de produção passa;
    P5 no aplicativo (e antes de se saber se é o app): nenhum botão da Apple, com a flag ligada.
  Roda: node --test src/components/auth/e1429-botao-apple.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";
import { recusasDoBuild, SITE_TESTE, SUPABASE_TESTE_HOST } from "../../../next.config.ts";

register("./e1429-harness/loader.mjs", import.meta.url);

const { BlocoSocial } = await import("./bloco-social.tsx");
const { BotaoApple } = await import("./botao-apple.tsx");
const { provedoresSociais, provedorLigado, pedidoOAuthDaWeb, ROTULO_APPLE, ROTULO_GOOGLE } = await import("../../lib/auth/provedores-sociais.ts");

type Provedor = "google" | "apple";
const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"));
const PRODUCAO = { google: true, apple: true, noApp: false };

function bloco(sociais: Provedor[], aoEscolher: (p: Provedor) => void = () => {}) {
  return h(BlocoSocial, { sociais, ocupado: false, aoEscolher, avisoGoogle: "aviso" });
}

/** Os elementos que o BlocoSocial devolve (chamado como função: o clique é o onClick do próprio elemento). */
function elementos(no: ReactNode, saida: ReactElement[] = []): ReactElement[] {
  if (Array.isArray(no)) for (const n of no) elementos(n, saida);
  else if (isValidElement(no)) {
    saida.push(no);
    elementos((no.props as { children?: ReactNode }).children, saida);
  }
  return saida;
}

test("P1 — produção: o botão \"Continuar com a Apple\" aparece, preto, logo depois do Google e antes do \"ou\"", () => {
  const sociais = provedoresSociais(PRODUCAO);
  assert.deepEqual(sociais, ["google", "apple"]);
  const html = renderToStaticMarkup(bloco(sociais));
  assert.equal(ROTULO_APPLE, "Continuar com a Apple");
  const iApple = html.indexOf('data-testid="login-apple"');
  const iGoogle = html.indexOf(ROTULO_GOOGLE);
  const iOu = html.indexOf('data-testid="divisor-ou"');
  assert.ok(iApple > 0, "o botão da Apple está na página");
  assert.ok(iGoogle > 0 && iGoogle < iApple && iApple < iOu, "Google → Apple → \"ou\"");
  const botaoApple = html.slice(html.lastIndexOf("<button", iApple), html.indexOf("</button>", iApple));
  assert.match(botaoApple, /Continuar com a Apple/);
  assert.match(botaoApple, /type="button"/);
  assert.match(botaoApple, /<svg[^>]*aria-hidden="true"/, "a maçã");
});

test("P2 — o clique na Apple escolhe \"apple\" (e o do Google, \"google\"), e a página manda essa escolha ao Supabase", () => {
  const escolhidos: Provedor[] = [];
  const arvore = (BlocoSocial as (p: unknown) => ReactNode)({ sociais: ["google", "apple"], ocupado: false, aoEscolher: (p: Provedor) => escolhidos.push(p), avisoGoogle: "aviso" });
  const els = elementos(arvore);
  const apple = els.find((e) => e.type === BotaoApple);
  assert.ok(apple, "o BlocoSocial usa o BotaoApple");
  (apple.props as { onClick: () => void }).onClick();
  const google = els.find((e) => e.type !== BotaoApple && (e.props as { onClick?: unknown }).onClick);
  assert.ok(google, "o botão do Google");
  (google.props as { onClick: () => void }).onClick();
  assert.deepEqual(escolhidos, ["apple", "google"]);

  // O pedido ao Supabase: o provedor escolhido, com a volta para /auth/callback.
  const volta = "https://vivanomads.com.br/auth/callback";
  assert.deepEqual(pedidoOAuthDaWeb("apple", volta), { provider: "apple", options: { redirectTo: volta } });
  assert.deepEqual(pedidoOAuthDaWeb("google", volta), { provider: "google", options: { redirectTo: volta } });

  // A página: o clique do bloco chega a handleSocial, e o ramo da web pede ao Supabase exatamente pedidoOAuthDaWeb.
  const pagina = ler("src/app/auth/page.tsx");
  assert.match(pagina, /aoEscolher=\{\(p\) => handleSocial\(p\)\}/);
  assert.match(pagina, /if \(!noApp\) \{\s*await supabase\.auth\.signInWithOAuth\(pedidoOAuthDaWeb\(provedor, enderecoDaVoltaSocial\(SITE_URL, /);
});

test("P3 — só entra pelo provedor com a flag ligada; a flag da Apple é NEXT_PUBLIC_LOGIN_APPLE_ATIVO === \"on\"", () => {
  assert.equal(provedorLigado("apple", { google: true, apple: true }), true);
  assert.equal(provedorLigado("apple", { google: true, apple: false }), false, "Apple desligada: o clique não faz nada");
  assert.equal(provedorLigado("google", { google: true, apple: false }), true);
  assert.equal(provedorLigado("google", { google: false, apple: true }), false);
  const pagina = ler("src/app/auth/page.tsx");
  assert.match(pagina, /if \(!provedorLigado\(provedor, \{ google: LOGIN_GOOGLE_ATIVO, apple: LOGIN_APPLE_ATIVO \}\)\) return;/);
  assert.match(pagina, /provedoresSociais\(\{ google: LOGIN_GOOGLE_ATIVO, apple: LOGIN_APPLE_ATIVO, noApp: modoApp \}\)/);
  assert.match(ler("src/lib/flags.ts"), /export const LOGIN_APPLE_ATIVO = process\.env\.NEXT_PUBLIC_LOGIN_APPLE_ATIVO === "on";/);
});

test("P4 — ambiente de testes: sem a flag, nada da Apple; com a flag, o build do site de testes é recusado", () => {
  const sociais = provedoresSociais({ google: true, apple: false, noApp: false });
  assert.deepEqual(sociais, ["google"]);
  const html = renderToStaticMarkup(bloco(sociais));
  assert.doesNotMatch(html, /Apple|login-apple/);
  assert.equal(renderToStaticMarkup(bloco(provedoresSociais({ google: false, apple: false, noApp: false }))), "", "sem nenhum botão, nada");

  const siteDeTestes = { VERCEL_ENV: "preview", NEXT_PUBLIC_SITE_URL: SITE_TESTE, NEXT_PUBLIC_SUPABASE_URL: `https://${SUPABASE_TESTE_HOST}`, PRODUCAO_SUPABASE_HOST: "producao123.supabase.co", CADASTRO_FECHADO: "on", INTEGRACOES_SIMULADAS: "on" };
  assert.deepEqual(recusasDoBuild(siteDeTestes), [], "o site de testes, sem a Apple, constrói");
  assert.ok(recusasDoBuild({ ...siteDeTestes, NEXT_PUBLIC_LOGIN_APPLE_ATIVO: "on" }).some((m) => /Apple/.test(m)), "com a Apple ligada, recusa");
  const producao = { VERCEL_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://vivanomads.com.br", NEXT_PUBLIC_SUPABASE_URL: "https://producao123.supabase.co" };
  assert.deepEqual(recusasDoBuild({ ...producao, NEXT_PUBLIC_LOGIN_APPLE_ATIVO: "on" }), [], "produção com a Apple ligada: constrói");
});

test("P5 — no aplicativo (e antes de se saber se é o app): nenhum botão da Apple, mesmo com a flag ligada", () => {
  for (const noApp of [true, null]) {
    const sociais = provedoresSociais({ google: true, apple: true, noApp });
    assert.deepEqual(sociais, []);
    assert.equal(renderToStaticMarkup(bloco(sociais)), "");
  }
});
