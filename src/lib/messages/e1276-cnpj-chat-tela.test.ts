/*
  E1276 fechado "sem efeito" (lote 53, ORDEM-DUET 1506) — o lado da TELA do chat, casos (e) e (f) da t1825 (o lado do
  banco está na t1825, executado). A tela (o aviso antes de enviar e a guarda do servidor usam o guardContactInfo) e o
  banco (a contem_documento da 0354) tratam o CNPJ da mesma forma.
  Roda: node --test src/lib/messages/e1276-cnpj-chat-tela.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { guardContactInfo } from "./contact-guard.ts";
import { avisoAntesDeEnviar } from "./aviso-envio.ts";

// O CNPJ pontuado é apanhado pela regra do RG; os 14 dígitos seguidos passam (E1059). Mudar isto é decisão, não efeito colateral.
test("(e) a tela recusa o CNPJ pontuado como documento", () => {
  const texto = "o CNPJ da empresa é 12.345.678/0001-95, pode conferir";
  assert.equal(guardContactInfo(texto).documento, true);
  assert.equal(avisoAntesDeEnviar(texto).tipo, "documento");
});

// O CNPJ pontuado é apanhado pela regra do RG; os 14 dígitos seguidos passam (E1059). Mudar isto é decisão, não efeito colateral.
test("(f) a tela deixa passar os 14 dígitos seguidos, de acordo com o E1059", () => {
  const texto = "o CNPJ da empresa é 12345678000195, pode conferir";
  assert.equal(guardContactInfo(texto).documento, false);
  assert.equal(avisoAntesDeEnviar(texto).tipo, "livre");
});
