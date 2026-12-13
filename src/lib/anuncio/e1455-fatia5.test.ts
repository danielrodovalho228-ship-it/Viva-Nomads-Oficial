/*
  E1455 (E1454 fatia 5, 12/12) — "Fazer uma pergunta" (quadro "Ao tocar em Fazer uma pergunta" do mockup do celular).
   • P1 o botão só existe se a identidade do proprietário está confirmada pela CAF (o estado "confirmada" da fonte
     única); conferida pela equipa, vencida, em breve ou sem leitura: nem aparece. No exemplo, nunca.
   • P2 o selo de confiança de quem pergunta mostra SÓ o que está de facto confirmado; sem nada confirmado, nada.
   • P3 a recusa do servidor manda a tela: o caminho que o servidor devolve (entrar, confirmar a identidade); sem
     sessão e sem caminho, o /auth com a volta interna ao anúncio. Nunca um caminho de fora.
   • P4 os textos do mockup, sem campo de WhatsApp nem contacto; o nome do proprietário, sem supor o género.
  Roda: node --test src/lib/anuncio/e1455-fatia5.test.ts
*/
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  TEXTOS_PERGUNTA,
  caminhoDaRecusa,
  introDaPergunta,
  linhasDoSelo,
  mostraBotaoPergunta,
  respostaDaPergunta,
} from "./pergunta-ao-dono.ts";

const real = { id: "8b0c1f9e-1111-4222-8333-444455556666" };
const exemplo = { id: "ube-003" };

test("P1: o botão só com a CAF do proprietário confirmada; nunca no exemplo", () => {
  assert.equal(mostraBotaoPergunta(real, { identidadeCaf: true }), true);
  assert.equal(mostraBotaoPergunta(real, { identidadeCaf: false }), false);
  assert.equal(mostraBotaoPergunta(real, null), false);
  assert.equal(mostraBotaoPergunta(real, undefined), false);
  assert.equal(mostraBotaoPergunta(real, {}), false);
  assert.equal(mostraBotaoPergunta(exemplo, { identidadeCaf: true }), false);
});

test("P2: o selo mostra só o confirmado", () => {
  assert.deepEqual(linhasDoSelo({ identidadeCaf: true, emailConfirmado: true, telefoneVerificado: true }), [
    "Identidade confirmada pela CAF",
    "E-mail e telefone verificados",
  ]);
  assert.deepEqual(linhasDoSelo({ identidadeCaf: true, emailConfirmado: true, telefoneVerificado: false }), ["Identidade confirmada pela CAF", "E-mail verificado"]);
  assert.deepEqual(linhasDoSelo({ identidadeCaf: false, emailConfirmado: false, telefoneVerificado: true }), ["Telefone verificado"]);
  assert.deepEqual(linhasDoSelo({ identidadeCaf: false, emailConfirmado: false, telefoneVerificado: false }), []);
  assert.deepEqual(linhasDoSelo(null), []);
});

test("P3: a recusa segue o caminho do servidor; sem caminho e sem sessão, o /auth com a volta ao anúncio; nada de fora", () => {
  const id = real.id;
  assert.deepEqual(caminhoDaRecusa(id, { pergunta: { caminho: { rotulo: "Confirmar a identidade", href: "/dashboard/verificacao" } } }), {
    rotulo: "Confirmar a identidade",
    href: "/dashboard/verificacao",
  });
  assert.deepEqual(caminhoDaRecusa(id, { needsAuth: true }), { rotulo: "Entrar", href: `/auth?redirect=${encodeURIComponent(`/imoveis/${id}`)}` });
  // Um caminho de fora nunca vira link: cai no /auth interno (com sessão em falta) ou em nada.
  assert.deepEqual(caminhoDaRecusa(id, { needsAuth: true, pergunta: { caminho: { rotulo: "x", href: "https://golpe.example/entrar" } } }), {
    rotulo: "Entrar",
    href: `/auth?redirect=${encodeURIComponent(`/imoveis/${id}`)}`,
  });
  assert.equal(caminhoDaRecusa(id, { pergunta: { caminho: { rotulo: "x", href: "//golpe.example" } } }), null);
  assert.equal(caminhoDaRecusa(id, { ok: true }), null);
  assert.equal(caminhoDaRecusa(id, null), null);
});

test("P4: os textos do mockup, sem WhatsApp e sem género suposto", () => {
  assert.equal(
    introDaPergunta("Lúcia B."),
    "Pergunte a Lúcia B. sobre este imóvel. A pergunta só existe com sessão iniciada e identidade confirmada pela CAF, a sua e a de Lúcia B.. Não custa nada.".replace("B.. ", "B. "),
  );
  assert.match(TEXTOS_PERGUNTA.aviso, /^Fale sempre pela Viva\. A conversa fica registrada e protegida\. Nunca passe o seu telefone nem o seu e-mail por fora da plataforma, e nunca pague nada por fora\. A Viva nunca pede pagamentos por fora\.$/);
  assert.equal(TEXTOS_PERGUNTA.seloTitulo, "O seu selo de confiança vai junto com a pergunta.");
  assert.equal(TEXTOS_PERGUNTA.notaDoBotao, "Só com sessão iniciada e identidade confirmada pela CAF, dos dois lados.");
  // A linha do tempo de resposta é a mesma do cartão do preço (linhaRespostaJuntoAoPreco); sem métrica, só a 2.ª frase.
  assert.equal(respostaDaPergunta("Lúcia costuma responder em até 12 horas"), "Lúcia costuma responder em até 12 horas. A resposta chega pela Viva, ao seu e-mail e ao sino.");
  assert.equal(respostaDaPergunta(null), "A resposta chega pela Viva, ao seu e-mail e ao sino.");
  for (const t of Object.values(TEXTOS_PERGUNTA)) assert.doesNotMatch(t, /whats|zap/i);
});
