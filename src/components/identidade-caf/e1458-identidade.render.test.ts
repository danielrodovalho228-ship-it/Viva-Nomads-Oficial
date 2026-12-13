/*
  E1458 · B. A identidade confirmada — prova de RENDERIZAÇÃO das 4 telas reais (B1 a B4 do mockup 56539943), elemento a
  elemento: "Voltar", o título, a linha de contexto, o cartão, o primário (um só por tela) e a nota de baixo.
   • R1 B1 porquê: "Para que serve", o que abre (perguntas e pedido, em destaque), a CAF e "os documentos não ficam na
     Viva", "Começar a confirmação" e a nota;
   • R2 B2 o documento: Passo 1 de 2, a moldura tracejada com o texto em duas linhas, a dica, "Tirar a foto" e a nota;
   • R3 B3 a selfie: Passo 2 de 2, o círculo tracejado, a dica, quem confere, "Tirar a foto";
   • R4 B4 o selo: "Nome · confirmada hoje", O seu selo, as linhas "Vale por 12 meses" e "Checagens regulares Em dia",
     o aviso e "Voltar" (o primário) para onde a pessoa estava;
   • R5 o erro aparece como alerta, e enviando desliga o primário; nenhum campo de ficheiro em tela nenhuma.
  Roda: node --test src/components/identidade-caf/e1458-identidade.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type JSX } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("../cadastro-v2/render-harness/loader.mjs", import.meta.url);

const T = await import("./telas-identidade.tsx");

type C = (p: Record<string, unknown>) => JSX.Element | null;
const r = (C: unknown, p: Record<string, unknown>) => renderToStaticMarkup(h(C as C, p));
const esc = (s: string) => renderToStaticMarkup(h("span", null, s)).slice(6, -7);
const primarios = (html: string) => (html.match(/data-cta="primary"/g) ?? []).length;
const tem = (html: string, s: string) => assert.ok(html.includes(esc(s)), `falta: ${s}`);
const noop = () => {};
const etiqueta = (html: string, id: string) => html.match(new RegExp(`<[a-z]+[^>]*data-testid="${id}"[^>]*>`))?.[0] ?? "";

test("R1: B1 porquê confirmar", () => {
  const html = r(T.TelaPorque, { voltarHref: "/imoveis/x", nome: "Marina Costa", onComecar: noop });
  assert.match(html, /data-testid="id-porque"/);
  assert.match(etiqueta(html, "id-voltar"), /href="\/imoveis\/x"/);
  tem(html, "Confirmar a identidade");
  tem(html, "Marina Costa · leva cerca de 2 minutos");
  tem(html, "Para que serve");
  assert.match(html, /<b[^>]*>fazer perguntas<\/b>/);
  assert.match(html, /<b[^>]*>pedir para morar<\/b>/);
  tem(html, "Os seus documentos não ficam na Viva.");
  assert.match(etiqueta(html, "id-comecar"), /data-cta="primary"/);
  tem(html, "Começar a confirmação");
  tem(html, "Sem a confirmação, continua a ver as casas. Ela só é pedida quando vai falar ou pedir.");
  assert.equal(primarios(html), 1);
});

test("R2: B2 a foto do documento", () => {
  const html = r(T.TelaDocumento, { onVoltar: noop, onTirar: noop, enviando: false, erro: null });
  assert.match(html, /data-testid="id-documento"/);
  assert.match(etiqueta(html, "id-voltar"), /^<button/);
  tem(html, "A foto do documento");
  tem(html, "Passo 1 de 2 · RG ou CNH");
  const moldura = etiqueta(html, "id-moldura-documento");
  assert.match(moldura, /border-dashed/);
  assert.match(html, /Enquadre o documento inteiro aqui<br\/>com a foto virada para si/);
  tem(html, "Num lugar com luz, sem reflexo e sem cortar os cantos. Só a frente, se for a CNH aberta.");
  assert.match(etiqueta(html, "id-tirar-documento"), /data-cta="primary"/);
  tem(html, "A foto vai directa para a CAF, a parceira que confere.");
  assert.equal(primarios(html), 1);
});

test("R3: B3 a selfie", () => {
  const html = r(T.TelaSelfie, { onVoltar: noop, onTirar: noop, enviando: false, erro: null });
  assert.match(html, /data-testid="id-selfie"/);
  tem(html, "A sua foto");
  tem(html, "Passo 2 de 2 · prova de que é você");
  const circulo = etiqueta(html, "id-moldura-rosto");
  assert.match(circulo, /rounded-full/);
  assert.match(circulo, /border-dashed/);
  assert.match(html, /O seu rosto<br\/>dentro do círculo/);
  tem(html, "Sem óculos de sol e sem boné. A foto é comparada com a do documento.");
  tem(html, "Quem confere é a CAF. A Viva guarda só o resultado da conferência.");
  assert.match(etiqueta(html, "id-tirar-selfie"), /data-cta="primary"/);
  assert.equal(primarios(html), 1);
});

test("R4: B4 o selo ativo", () => {
  const html = r(T.TelaConfirmada, { voltarHref: "/imoveis/x", nome: "Marina Costa", quando: "confirmada hoje" });
  assert.match(html, /data-testid="id-confirmada"/);
  tem(html, "Identidade confirmada");
  assert.match(html, /data-testid="id-contexto"[^>]*>Marina Costa · confirmada hoje</);
  tem(html, "O seu selo");
  assert.match(html, /<b[^>]*>Identidade confirmada<\/b>/);
  tem(html, "Ele aparece no seu perfil, nos seus pedidos e nas suas perguntas, para o proprietário saber com quem está a falar.");
  assert.match(html, /data-testid="id-linha-0"[^>]*><span>Vale por<\/span><span[^>]*>12 meses<\/span>/);
  assert.match(html, /data-testid="id-linha-1"[^>]*><span>Checagens regulares<\/span><span[^>]*>Em dia<\/span>/);
  tem(html, "Perto do fim da validade, avisamos para confirmar outra vez. Leva 2 minutos.");
  const fim = etiqueta(html, "id-voltar-fim");
  assert.match(fim, /data-cta="primary"/);
  assert.match(fim, /href="\/imoveis\/x"/);
  assert.equal(primarios(html), 1);
});

test("R5: o erro como alerta, o primário desligado ao enviar, e nenhum campo de ficheiro", () => {
  const html = r(T.TelaSelfie, { onVoltar: noop, onTirar: noop, enviando: true, erro: "Não deu agora." });
  assert.match(html, /role="alert"[^>]*data-testid="id-erro"[^>]*>Não deu agora\.</);
  assert.match(etiqueta(html, "id-tirar-selfie"), / disabled=""/);
  const doc = r(T.TelaDocumento, { onVoltar: noop, onTirar: noop, enviando: false, erro: null });
  assert.doesNotMatch(etiqueta(doc, "id-tirar-documento"), / disabled=""/);
  assert.doesNotMatch(doc, /id-erro/);
  for (const x of [html, doc]) assert.doesNotMatch(x, /type="file"/);
});
