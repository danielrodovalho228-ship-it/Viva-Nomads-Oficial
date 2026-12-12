/*
  Pista 3 (mordida do #4566, E1429): enquanto a entrada está ocupada (um pedido já saiu), o botão da Apple fica
  desligado como o do Google — sem isso, um segundo toque manda um segundo pedido OAuth. Desenha o BlocoSocial REAL.
  Roda: node --test src/components/auth/e1429-ocupado-pista3.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./e1429-harness/loader.mjs", import.meta.url);
const { BlocoSocial } = await import("./bloco-social.tsx");

const botao = (html: string, marca: string) => {
  const i = html.indexOf(marca);
  assert.ok(i > 0, marca);
  return html.slice(html.lastIndexOf("<button", i), html.indexOf(">", html.lastIndexOf("<button", i)) + 1);
};
const desenhar = (ocupado: boolean) => renderToStaticMarkup(h(BlocoSocial, { sociais: ["google", "apple"], ocupado, aoEscolher: () => {}, avisoGoogle: "aviso" }));

test("P3-O1: ocupado → o botão da Apple (e o do Google) ficam desligados; livre → os dois clicáveis", () => {
  const ocupado = desenhar(true);
  assert.match(botao(ocupado, 'data-testid="login-apple"'), /\sdisabled(=""|\s|>)/, "Apple desligada enquanto ocupado");
  assert.match(botao(ocupado, "Continuar com o Google"), /\sdisabled(=""|\s|>)/, "Google desligado enquanto ocupado");
  const livre = desenhar(false);
  assert.doesNotMatch(botao(livre, 'data-testid="login-apple"'), /\sdisabled(=""|\s|>)/);
  assert.doesNotMatch(botao(livre, "Continuar com o Google"), /\sdisabled(=""|\s|>)/);
});
