// Minha conta F3 — a conta por dentro (mockup minha-conta, telas 5 e 15): o horário de silêncio e as formas de entrar.
// Roda: node --test --experimental-strip-types src/lib/conta/minha-conta-f3.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { HORARIO_SILENCIO } from "./tela-notificacoes.ts";
import { TEXTO_FORMAS_SO_LEITURA, formasDeEntrar } from "./formas-de-entrar.ts";
import { SILENCIO } from "../notifications/silencio.ts";

test("F3-1 o horário de silêncio sai da regra única (22h–7h, Brasília) e diz só o que a regra faz", () => {
  assert.equal(HORARIO_SILENCIO.titulo, "Horário de silêncio");
  assert.ok(HORARIO_SILENCIO.texto.startsWith(`Das ${SILENCIO.inicio}h às ${SILENCIO.fim}h (horário de Brasília)`));
  assert.match(HORARIO_SILENCIO.texto, /notificações no celular e os e-mails de sugestões esperam até as 7h\./);
  assert.match(HORARIO_SILENCIO.texto, /Só avisos de segurança da conta e prazos que vencem no próprio dia chegam nesse horário\./);
  assert.equal(HORARIO_SILENCIO.nota, "O sino do site recebe os avisos na hora, a qualquer hora.");
});

const google = { provider: "google", identity_data: { email: "marina@exemplo.com" } };
const email = { provider: "email", identity_data: { email: "marina@exemplo.com" } };

test("F3-2 Google ligado: mostra o e-mail da ligação; o código por e-mail está sempre disponível", () => {
  const f = formasDeEntrar({ identidades: [email, google], google: true, apple: false, emailDaConta: "marina@exemplo.com" });
  assert.deepEqual(f?.map((x) => [x.chave, x.estado, x.rotuloEstado]), [
    ["google", "ligado", "Ligado"],
    ["codigo_email", "sempre", "Sempre disponível"],
  ]);
  assert.equal(f?.[0].texto, "Ligado a marina@exemplo.com");
  assert.equal(f?.[1].texto, "Um código de uso único para marina@exemplo.com.");
});

test("F3-3 provedor ligado no site e não na conta: 'Não ligado'; desligado no site e fora da conta: some", () => {
  const f = formasDeEntrar({ identidades: [email], google: true, apple: true, emailDaConta: "a@b.co" });
  assert.deepEqual(f?.map((x) => [x.chave, x.estado]), [["google", "nao_ligado"], ["apple", "nao_ligado"], ["codigo_email", "sempre"]]);
  assert.equal(f?.[1].texto, "Entrar com a conta Apple.");
  assert.equal(f?.[1].rotuloEstado, "Não ligado");
  const g = formasDeEntrar({ identidades: [email], google: false, apple: false, emailDaConta: "a@b.co" });
  assert.deepEqual(g?.map((x) => x.chave), ["codigo_email"]);
});

test("F3-4 conta com a Apple ligada aparece mesmo com o botão da Apple desligado no site; ligação sem e-mail não inventa endereço", () => {
  const f = formasDeEntrar({ identidades: [{ provider: "apple", identity_data: {} }], google: false, apple: false, emailDaConta: "a@b.co" });
  assert.deepEqual(f?.map((x) => [x.chave, x.estado, x.texto]), [
    ["apple", "ligado", "Ligado a esta conta."],
    ["codigo_email", "sempre", "Um código de uso único para a@b.co."],
  ]);
  const branco = formasDeEntrar({ identidades: [{ provider: "google", identity_data: { email: "   " } }], google: true, apple: false, emailDaConta: null });
  assert.equal(branco?.[0].texto, "Ligado a esta conta.");
});

test("F3-5 sem e-mail na conta não promete código; leitura que falhou não vira lista", () => {
  assert.deepEqual(formasDeEntrar({ identidades: [google], google: true, apple: false, emailDaConta: null })?.map((x) => x.chave), ["google"]);
  assert.equal(formasDeEntrar({ identidades: null, google: true, apple: true, emailDaConta: "a@b.co" }), null);
  assert.equal(formasDeEntrar({ identidades: undefined, google: true, apple: true, emailDaConta: "a@b.co" }), null);
});

test("F3-6 o cartão não promete ligar nem desligar (a guarda G4 do E1308 proíbe juntar contas à mão)", () => {
  assert.equal(TEXTO_FORMAS_SO_LEITURA, "Esta lista mostra as formas ligadas à conta. Ligar ou desligar o Google ou a Apple não é feito por aqui.");
  assert.doesNotMatch(TEXTO_FORMAS_SO_LEITURA, /ainda|em breve/i);
});
