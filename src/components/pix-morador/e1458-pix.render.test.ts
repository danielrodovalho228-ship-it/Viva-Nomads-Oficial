/*
  E1458 · A. O pagamento com Pix — prova de RENDERIZAÇÃO das 5 telas reais (A1 a A5 do mockup 56539943), elemento a
  elemento: título, a linha de contexto, o cartão, o primário (um só por tela) e a nota de baixo.
   • P1 A1 escolher: Pix e Cartão como opções (Pix marcado), o aviso "Nunca pague por fora", "Continuar com o Pix";
   • P2 A2 o código: o relógio na linha de contexto, o QR do servidor, o copia-e-cola, "Copiar o código Pix" (secundário,
     o contorno do mockup) e a nota "esta tela muda sozinha"; sem QR do servidor, nenhuma imagem inventada;
   • P3 A3 à espera: o indicador a girar, o destaque, o texto e "Voltar ao contrato" (secundário) para o contrato;
   • P4 A4 confirmado: "Pix recebido · dd/mm, às hh:mm", as linhas do que foi pago com o Total, o texto do documento
     com a caução, e "Ver as instruções de chegada" (o primário) para a estadia;
   • P5 A5 expirado: "Nada foi cobrado", os dois textos, "Gerar um código novo" (primário) e a nota do banco;
   • P6 cada tela tem UM primário no máximo, e nenhuma pede dado do banco do morador.
  Roda: node --test src/components/pix-morador/e1458-pix.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type JSX } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TEXTOS_PIX } from "../../lib/pix-morador/pix.ts";

register("../cadastro-v2/render-harness/loader.mjs", import.meta.url);

const T = await import("./telas-pix.tsx");

type C = (p: Record<string, unknown>) => JSX.Element | null;
const r = (C: unknown, p: Record<string, unknown>) => renderToStaticMarkup(h(C as C, p));
const esc = (s: string) => renderToStaticMarkup(h("span", null, s)).slice(6, -7);
const primarios = (html: string) => (html.match(/data-cta="primary"/g) ?? []).length;
const tem = (html: string, s: string) => assert.ok(html.includes(esc(s)), `falta: ${s}`);
const noop = () => {};
/** A etiqueta de abertura do elemento com aquele data-testid (a ordem dos atributos não importa). */
const etiqueta = (html: string, id: string) => html.match(new RegExp(`<[a-z]+[^>]*data-testid="${id}"[^>]*>`))?.[0] ?? "";

const ESTADIA = "/dashboard/estadia/7a0c1f9e-1111-4222-8333-444455556666";

test("P1: A1 escolher a forma", () => {
  const html = r(T.TelaEscolherForma, { voltarHref: ESTADIA, contrato: "VN-2611-0087", valor: 8450, forma: "pix", onForma: noop, onContinuar: noop, enviando: false, erro: null });
  assert.match(html, /data-testid="pix-escolher"/);
  tem(html, "Como quer pagar?");
  tem(html, "Contrato VN-2611-0087 · vence agora R$ 8.450");
  tem(html, "Escolher a forma");
  tem(html, TEXTOS_PIX.escolher.pix);
  tem(html, TEXTOS_PIX.escolher.cartao);
  tem(html, "O pagamento é feito dentro da Viva. Nunca pague por fora.");
  assert.match(etiqueta(html, "pix-forma-pix"), /aria-checked="true"/);
  assert.match(etiqueta(html, "pix-forma-cartao"), /aria-checked="false"/);
  assert.match(html, /data-testid="pix-continuar"[^>]*>[\s\S]*?Continuar com o Pix/);
  assert.equal(primarios(html), 1);
  assert.match(html, new RegExp(`href="${ESTADIA}"[^>]*data-testid="pix-voltar"`));
  // Com o cartão escolhido, o botão diz que o cartão ainda não há e fica desligado (nunca leva a um fim sem saída).
  const c = r(T.TelaEscolherForma, { voltarHref: ESTADIA, contrato: "VN-1", valor: 100, forma: "cartao", onForma: noop, onContinuar: noop, enviando: false, erro: null });
  assert.match(etiqueta(c, "pix-continuar"), / disabled=""/);
  assert.doesNotMatch(etiqueta(html, "pix-continuar"), / disabled=""/);
  tem(c, TEXTOS_PIX.escolher.cartaoIndisponivel);
  // O erro do servidor aparece por cima do botão.
  const e = r(T.TelaEscolherForma, { voltarHref: ESTADIA, contrato: "VN-1", valor: 100, forma: "pix", onForma: noop, onContinuar: noop, enviando: false, erro: "Falhou." });
  assert.match(e, /role="alert"[^>]*data-testid="pix-erro"[^>]*>Falhou\./);
});

test("P2: A2 o código Pix, com o relógio, o QR do servidor e o copia-e-cola", () => {
  const p = { voltarHref: ESTADIA, valor: 8450, relogio: "29:47", payload: "00020126br.gov.bcb.pix.exemplo", qr: "data:image/png;base64,AAA", onCopiar: noop, copiado: false };
  const html = r(T.TelaCodigoPix, p);
  assert.match(html, /data-testid="pix-codigo"/);
  tem(html, "Pague com o Pix");
  assert.match(html, /R\$ 8\.450 · o código expira em <b data-testid="pix-relogio"[^>]*>29:47<\/b>/);
  tem(html, "Aponte a câmera do banco");
  assert.match(html, /<img[^>]*src="data:image\/png;base64,AAA"[^>]*data-testid="pix-qr"/);
  tem(html, "Ou copie o código e cole no aplicativo do banco:");
  assert.match(html, /data-testid="pix-copia-e-cola"[^>]*>00020126br\.gov\.bcb\.pix\.exemplo</);
  assert.match(html, /data-testid="pix-copiar"[^>]*>[\s\S]*?Copiar o código Pix/);
  assert.equal(primarios(html), 0, "o copiar é o contorno (secundário) do mockup");
  tem(html, "Assim que o banco confirmar, esta tela muda sozinha.");
  assert.match(html, /aria-live="polite"/);
  const sem = r(T.TelaCodigoPix, { ...p, qr: null });
  assert.doesNotMatch(sem, /data-testid="pix-qr"/);
  const copiado = r(T.TelaCodigoPix, { ...p, copiado: true });
  tem(copiado, "Código copiado");
});

test("P3: A3 à espera", () => {
  const html = r(T.TelaEsperaPix, { voltarHref: ESTADIA, valor: 8450, contrato: "VN-2611-0087", contratoHref: `${ESTADIA}/contrato` });
  assert.match(html, /data-testid="pix-espera"/);
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  tem(html, "Aguardando o pagamento");
  tem(html, "Pix de R$ 8.450 · contrato VN-2611-0087");
  assert.match(html, /data-testid="pix-girando"[^>]*aria-hidden="true"/);
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.match(html, /<b>Estamos aguardando a confirmação do banco\.<\/b>/);
  tem(html, TEXTOS_PIX.espera.texto);
  assert.match(html, new RegExp(`href="${ESTADIA}/contrato"[^>]*data-testid="pix-voltar-contrato"[^>]*>[\\s\\S]*?Voltar ao contrato`));
  assert.equal(primarios(html), 0);
});

test("P4: A4 confirmado, com o recibo e as instruções de chegada", () => {
  const html = r(T.TelaPixConfirmado, {
    voltarHref: ESTADIA,
    quando: "10/12, às 14:32",
    itens: [
      { chave: "meses", rotulo: "Primeiros 2 meses", valor: 8200 },
      { chave: "preparo", rotulo: "Limpeza de preparo", valor: 250 },
    ],
    total: 8450,
    caucao: 4100,
    instrucoesHref: ESTADIA,
  });
  assert.match(html, /data-testid="pix-confirmado"/);
  tem(html, "Pagamento confirmado");
  tem(html, "Pix recebido · 10/12, às 14:32");
  tem(html, "O que foi pago");
  assert.match(html, /data-testid="pix-linha-meses"[^>]*><span>Primeiros 2 meses<\/span><span[^>]*>R\$ 8\.200<\/span>/);
  assert.match(html, /data-testid="pix-linha-preparo"[^>]*><span>Limpeza de preparo<\/span><span[^>]*>R\$ 250<\/span>/);
  assert.match(html, /data-testid="pix-linha-total"[^>]*><span>Total<\/span><span[^>]*>R\$ 8\.450<\/span>/);
  // Asserção alterada (ronda do Gerente, 14/12): a caução diz a frase regulada, não o "guardada na Viva" do mockup.
  tem(html, "paga direto ao proprietário — a Viva não recebe nem segura esse dinheiro.");
  assert.doesNotMatch(html, /guardada na Viva/);
  assert.match(html, new RegExp(`href="${ESTADIA}"[^>]*data-testid="pix-instrucoes"[^>]*>[\\s\\S]*?Ver as instruções de chegada`));
  assert.equal(primarios(html), 1);
});

test("P5: A5 o código expirou, sem cobrança e sem perder a casa", () => {
  const html = r(T.TelaPixExpirado, { voltarHref: ESTADIA, valor: 8450, contrato: "VN-2611-0087", onGerar: noop, enviando: false, erro: null });
  assert.match(html, /data-testid="pix-expirado"/);
  tem(html, "O código expirou");
  tem(html, "Pix de R$ 8.450 · contrato VN-2611-0087");
  tem(html, "Nada foi cobrado");
  tem(html, TEXTOS_PIX.expirado.texto);
  tem(html, TEXTOS_PIX.expirado.quando);
  assert.match(html, /data-testid="pix-gerar-novo"[^>]*>[\s\S]*?Gerar um código novo/);
  tem(html, "Se pagou mesmo assim e o valor saiu da conta, ele volta sozinho pelo banco.");
  assert.equal(primarios(html), 1);
  const ocupado = r(T.TelaPixExpirado, { voltarHref: ESTADIA, valor: 8450, contrato: "VN-1", onGerar: noop, enviando: true, erro: null });
  assert.match(etiqueta(ocupado, "pix-gerar-novo"), / disabled=""/);
  assert.doesNotMatch(etiqueta(html, "pix-gerar-novo"), / disabled=""/);
});

test("P6: nenhuma tela pede dado do banco nem campo de texto", () => {
  const todas = [
    r(T.TelaEscolherForma, { voltarHref: ESTADIA, contrato: "VN-1", valor: 1, forma: "pix", onForma: noop, onContinuar: noop, enviando: false, erro: null }),
    r(T.TelaCodigoPix, { voltarHref: ESTADIA, valor: 1, relogio: "01:00", payload: "x", qr: null, onCopiar: noop, copiado: false }),
    r(T.TelaEsperaPix, { voltarHref: ESTADIA, valor: 1, contrato: "VN-1", contratoHref: ESTADIA }),
    r(T.TelaPixConfirmado, { voltarHref: ESTADIA, quando: "x", itens: [], total: 1, caucao: 0, instrucoesHref: ESTADIA }),
    r(T.TelaPixExpirado, { voltarHref: ESTADIA, valor: 1, contrato: "VN-1", onGerar: noop, enviando: false, erro: null }),
  ];
  for (const html of todas) {
    assert.doesNotMatch(html, /<input|<textarea/);
    assert.ok(primarios(html) <= 1);
    assert.match(html, /data-testid="pix-voltar"/);
  }
});
