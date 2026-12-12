/*
  LOGIN-APPLE: quais botões sociais a entrada mostra, com a flag da Apple desligada (padrão) e ligada.
  Roda: node --test src/lib/auth/provedores-sociais.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ROTULO_APPLE, provedoresSociais } from "./provedores-sociais.ts";

const ler = (rel: string) => readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");

test("flag da Apple desligada: a lista é a de hoje (só o Google quando ele está ligado)", () => {
  assert.deepEqual(provedoresSociais({ google: true, apple: false }), ["google"]);
  assert.deepEqual(provedoresSociais({ google: false, apple: false }), []);
});

test("flag da Apple ligada: a Apple aparece, logo abaixo do Google (E1311, matriz V1)", () => {
  assert.deepEqual(provedoresSociais({ google: true, apple: true }), ["google", "apple"]);
  assert.deepEqual(provedoresSociais({ google: false, apple: true }), ["apple"]);
});

test("a flag nasce desligada: só liga com NEXT_PUBLIC_LOGIN_APPLE_ATIVO=\"on\"", () => {
  const flags = ler("lib/flags.ts");
  assert.match(flags, /export const LOGIN_APPLE_ATIVO = process\.env\.NEXT_PUBLIC_LOGIN_APPLE_ATIVO === "on";/);
  assert.match(ler("config/chaves-ambiente.ts"), /nome: "LOGIN_APPLE_ATIVO"[^}]*variavel: "NEXT_PUBLIC_LOGIN_APPLE_ATIVO"/);
});

test("a entrada usa a lista pura e o botão da Apple; o clique continua travado pela flag", () => {
  const pagina = ler("app/auth/page.tsx");
  assert.match(pagina, /provedoresSociais\(\{ google: LOGIN_GOOGLE_ATIVO, apple: LOGIN_APPLE_ATIVO, noApp: modoApp \}\)/);
  // E1311: os botões moram em components/auth/bloco-social.tsx; a página liga o clique a handleSocial.
  const bloco = ler("components/auth/bloco-social.tsx");
  assert.match(bloco, /<BotaoApple key=\{p\} disabled=\{ocupado\} onClick=\{\(\) => aoEscolher\("apple"\)\} \/>/);
  assert.match(pagina, /ocupado=\{loading\}\s+aoEscolher=\{\(p\) => handleSocial\(p\)\}/);
  // ASSERÇÃO ALTERADA (E1429): a trava da flag passou para provedorLigado (a mesma regra, pura e testada no E1429).
  assert.match(pagina, /if \(!provedorLigado\(provedor, \{ google: LOGIN_GOOGLE_ATIVO, apple: LOGIN_APPLE_ATIVO \}\)\) return;/);
  assert.ok(!/Continuar com Apple/.test(pagina), "o texto antigo (sem o artigo) saiu");
  // E1311: o botão do Google leva o "G" oficial em vez do globo; o texto não mudou.
  assert.match(bloco, /<LogoGoogle \/> \{ROTULO_GOOGLE\}/);
});

test("botão da Apple: preto (variante night), maçã sem biblioteca de ícones, texto localizado oficial", () => {
  const botao = ler("components/auth/botao-apple.tsx");
  assert.match(botao, /variant="night"/);
  assert.match(botao, /<svg aria-hidden="true"/);
  assert.match(botao, /data-testid="login-apple"/);
  assert.equal(ROTULO_APPLE, "Continuar com a Apple");
});
