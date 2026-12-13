/*
  Pista 3 (mordida do #4673, E1455 fatia 5, 12/12): travas para os mutantes que os testes do PR deixavam vivos.
   • P3-T1 a tela: enquanto envia, "Enviar pergunta" fica desligado (nada de pergunta em dobro); tocar dentro da janela
     não a fecha;
   • P3-T2 o botão do cartão leva a marca de CTA secundário (a trava "um primário por tela" lê data-cta);
   • P3-T3 o selo de quem pergunta só diz CAF com o estado "confirmada", e sem o cliente de serviço nunca a afirma;
   • P3-T4 a página: sem sessão vai ao /auth; a pergunta vai como "duvida"; só ok fecha a tela e marca a dúvida enviada;
     sem resposta nem caminho, o erro de conexão aparece.
  Roda: node --test src/components/property/e4673-pergunta-pista3.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type JSX } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

register("./e1454-render-harness/loader.mjs", import.meta.url);

const { PerguntaAoDono } = await import("./pergunta-ao-dono.tsx");

type C = (p: Record<string, unknown>) => JSX.Element | null;
const r = (C: unknown, p: Record<string, unknown>) => renderToStaticMarkup(h(C as C, p));
const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(rel, import.meta.url), "utf8"));
const nada = () => {};
const base = { property: { id: "x", title: "Casa", monthlyPrice: 3000 }, nomeDono: "Lúcia B.", respostaLinha: null, selo: null, onTexto: nada, recusa: null, erro: null, onEnviar: nada, onFechar: nada };

test("P3-T1 enquanto envia, 'Enviar pergunta' fica desligado; tocar dentro da janela não a fecha", () => {
  const html = r(PerguntaAoDono, { ...base, texto: "A casa aceita gato?", enviando: true });
  assert.match(html, /<button[^>]*disabled=""[^>]*data-testid="pergunta-enviar"|<button[^>]*data-testid="pergunta-enviar"[^>]*disabled=""/);
  assert.match(ler("./pergunta-ao-dono.tsx"), /data-testid="pergunta-ao-dono"[\s\S]{0,200}onClick=\{\(e\) => e\.stopPropagation\(\)\}/);
});

test("P3-T2 o botão 'Fazer uma pergunta' leva a marca de CTA secundário", () => {
  assert.match(ler("./owner-card.tsx"), /data-testid="dono-fazer-pergunta"\s*data-cta=\{marcaCta\("secondary"\)\}/);
});

test("P3-T3 o selo de quem pergunta: CAF só com 'confirmada'; sem cliente de serviço, nunca CAF", () => {
  const f = ler("../../lib/data/pergunta-selo-actions.ts");
  assert.match(f, /identidadeCaf: identidade\?\.estado === "confirmada"/);
  assert.match(f, /if \(!admin\) return \{ identidadeCaf: false,/);
});

test("P3-T4 a página: sem sessão vai ao /auth; 'duvida'; só ok fecha e marca; sem resposta, o erro de conexão", () => {
  const p = ler("../../app/(public)/imoveis/[id]/property-detail.tsx");
  assert.match(p, /if \(semLogin\) \{\s*router\.push\(urlEntrarVoltandoAqui\(property\.id\)\);\s*return;\s*\}/);
  assert.match(p, /requestLead\(property\.id, property\.title, "duvida", pergunta\.texto\)/);
  assert.match(p, /if \(r\?\.ok\) \{\s*setPergunta\(\(p\) => \(\{ \.\.\.p, aberta: false, enviando: false \}\)\);\s*setSent\(\(s\) => \(\{ \.\.\.s, duvida: true \}\)\);/);
  assert.match(p, /erro: r\?\.error \?\? \(recusa \? null : "Não foi possível enviar agora\. Verifique a conexão e tente novamente\."\)/);
});
