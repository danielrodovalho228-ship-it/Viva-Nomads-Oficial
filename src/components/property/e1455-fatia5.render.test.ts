/*
  E1455 (E1454 fatia 5, 12/12) — o desenho de "Fazer uma pergunta" (quadro "Ao tocar em Fazer uma pergunta" e cartão
  "Sobre o proprietário" do mockup do celular). Prova de RENDERIZAÇÃO dos .tsx reais (harness da fatia 1):
   • R1 cartão do proprietário com a CAF dele confirmada: o botão "Fazer uma pergunta" (secundário) e a nota "Só com
     sessão iniciada e identidade confirmada pela CAF, dos dois lados."; sem a CAF confirmada, nem botão nem nota;
   • R2 a tela da pergunta: título, a frase com o nome do proprietário, "O imóvel", "A sua pergunta" (rótulo ligado
     ao campo), o aviso de segurança, o selo de confiança só com o confirmado, a resposta pela Viva, e a barra de baixo
     "Grátis · Não é pedir o imóvel" com "Enviar pergunta" (o único primário). SEM campo de WhatsApp nem telefone;
   • R3 sem nada confirmado de quem pergunta, o cartão do selo não aparece (nunca uma linha "por confirmar");
   • R4 a recusa do servidor vira o caminho que ele devolve (link interno), por cima do botão de enviar.
  Roda: node --test src/components/property/e1455-fatia5.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type JSX } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SAMPLE_PROPERTIES } from "../../lib/properties.ts";
import type { Property } from "../../lib/types.ts";
import { TEXTOS_PERGUNTA } from "../../lib/anuncio/pergunta-ao-dono.ts";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

register("./e1454-render-harness/loader.mjs", import.meta.url);

const { OwnerCard } = await import("./owner-card.tsx");
const { PerguntaAoDono } = await import("./pergunta-ao-dono.tsx");

type C = (p: Record<string, unknown>) => JSX.Element | null;
const r = (C: unknown, p: Record<string, unknown>) => renderToStaticMarkup(h(C as C, p));
const esc = (s: string) => renderToStaticMarkup(h("span", null, s)).slice(6, -7);

const real: Property = { ...SAMPLE_PROPERTIES.find((p) => p.id === "ube-003")!, id: "8b0c1f9e-1111-4222-8333-444455556666", title: "Casa 3 quartos no Tibery", monthlyPrice: 4100 } as Property;
const dono = (identidadeCaf: boolean) => ({
  id: "9c0c1f9e-1111-4222-8333-444455556666",
  nome: "Lúcia B.",
  fotoUrl: null,
  desde: "2024-11-01",
  cidade: "Uberlândia",
  bio: null,
  idiomas: ["Português"],
  imoveisAtivos: 5,
  estadiasConcluidas: 21,
  resposta: null,
  reputacao: { media: 0, n: 0 },
  selos: [],
  identidadeConfirmada: identidadeCaf ? "Identidade confirmada" : null,
  identidadeCaf,
});

test("R1: o botão 'Fazer uma pergunta' só com a CAF do proprietário confirmada", () => {
  const com = r(OwnerCard, { property: real, proprietario: dono(true), onPergunta: () => {} });
  const botao = com.match(/<button[^>]*data-testid="dono-fazer-pergunta"[^>]*>[\s\S]*?<\/button>/);
  assert.ok(botao, "falta o botão");
  assert.match(botao![0], /Fazer uma pergunta/);
  assert.doesNotMatch(botao![0], /bg-forest|variant-primary/);
  assert.ok(com.includes(esc(TEXTOS_PERGUNTA.notaDoBotao)));
  assert.doesNotMatch(com, />\s*Enviar mensagem\s*</);

  const sem = r(OwnerCard, { property: real, proprietario: dono(false), onPergunta: () => {} });
  assert.doesNotMatch(sem, /dono-fazer-pergunta/);
  assert.ok(!sem.includes(esc(TEXTOS_PERGUNTA.notaDoBotao)));
  assert.doesNotMatch(sem, />\s*Enviar mensagem\s*</);
});

const base = {
  property: real,
  nomeDono: "Lúcia B.",
  respostaLinha: "Lúcia costuma responder em até 12 horas",
  selo: { identidadeCaf: true, emailConfirmado: true, telefoneVerificado: true },
  texto: "",
  onTexto: () => {},
  enviando: false,
  recusa: null,
  erro: null,
  onEnviar: () => {},
  onFechar: () => {},
};

test("R2: a tela da pergunta igual ao mockup, sem WhatsApp", () => {
  const html = r(PerguntaAoDono, base);
  assert.match(html, /data-testid="pergunta-ao-dono"/);
  assert.match(html, />Fazer uma pergunta</);
  assert.ok(html.includes(esc("Pergunte a Lúcia B. sobre este imóvel.")));
  assert.match(html, />O imóvel</);
  assert.ok(html.includes(esc("Casa 3 quartos no Tibery")));
  assert.match(html, /R\$\s?4\.100\/mês/);
  const rotulo = html.match(/<label[^>]*for="([^"]+)"[^>]*>A sua pergunta<\/label>/);
  assert.ok(rotulo, "o rótulo 'A sua pergunta' ligado ao campo");
  assert.match(html, new RegExp(`<textarea[^>]*id="${rotulo![1]}"`));
  assert.ok(html.includes(esc("Ex.: A casa aceita um cachorro de porte médio?")));
  assert.ok(html.includes(esc(TEXTOS_PERGUNTA.aviso)));
  const selo = html.match(/<div[^>]*data-testid="pergunta-selo"[^>]*>[\s\S]*?<\/ul>/);
  assert.ok(selo, "falta o cartão do selo");
  assert.ok(selo![0].includes(esc(TEXTOS_PERGUNTA.seloTitulo)));
  assert.ok(selo![0].includes("Identidade confirmada pela CAF"));
  assert.ok(selo![0].includes("E-mail e telefone verificados"));
  assert.ok(html.includes(esc("Lúcia costuma responder em até 12 horas. A resposta chega pela Viva, ao seu e-mail e ao sino.")));
  assert.match(html, />Grátis</);
  assert.ok(html.includes(esc("Não é pedir o imóvel")));
  const enviar = html.match(/<button[^>]*data-testid="pergunta-enviar"[^>]*>[\s\S]*?<\/button>/)![0];
  assert.match(enviar, /Enviar pergunta/);
  assert.match(enviar, /disabled=""/, "sem texto, o enviar fica desligado");
  assert.equal((html.match(/data-cta="primary"/g) ?? []).length, 1, "um só primário");
  assert.doesNotMatch(html, /whats|zap/i);
  assert.doesNotMatch(html, /type="tel"|inputmode="tel"/i);
  assert.doesNotMatch(html, /role="dialog"[^>]*>[\s\S]*role="dialog"/);
});

test("R3: sem nada confirmado de quem pergunta, sem cartão do selo", () => {
  const html = r(PerguntaAoDono, { ...base, selo: { identidadeCaf: false, emailConfirmado: false, telefoneVerificado: false } });
  assert.doesNotMatch(html, /data-testid="pergunta-selo"/);
  assert.doesNotMatch(html, /por confirmar|não confirmad/i);
  const html2 = r(PerguntaAoDono, { ...base, selo: { identidadeCaf: false, emailConfirmado: true, telefoneVerificado: false } });
  const selo = html2.match(/<div[^>]*data-testid="pergunta-selo"[^>]*>[\s\S]*?<\/ul>/)![0];
  assert.doesNotMatch(selo, /CAF/);
  assert.ok(selo.includes("E-mail verificado"));
});

test("R4: a recusa do servidor mostra o caminho devolvido", () => {
  const html = r(PerguntaAoDono, { ...base, texto: "Aceita cachorro?", recusa: { rotulo: "Confirmar a identidade", href: "/dashboard/verificacao" }, erro: "Para perguntar, confirme a sua identidade." });
  const link = html.match(/<a[^>]*data-testid="pergunta-recusa-caminho"[^>]*>[\s\S]*?<\/a>/);
  assert.ok(link);
  assert.match(link![0], /href="\/dashboard\/verificacao"/);
  assert.match(link![0], /Confirmar a identidade/);
  assert.ok(html.includes(esc("Para perguntar, confirme a sua identidade.")));
});

test("R5: a página liga o botão do cartão à tela e lê a CAF do proprietário do servidor", () => {
  const p = fonteSemComentarios(readFileSync(new URL("../../app/(public)/imoveis/[id]/property-detail.tsx", import.meta.url), "utf8"));
  assert.match(p, /<OwnerCard[\s\S]{0,400}onPergunta=\{exemplo \? undefined : abrirPergunta\}/);
  assert.match(p, /const abrirPergunta = /);
  assert.match(p, /<PerguntaAoDono\s/);
  const d = fonteSemComentarios(readFileSync(new URL("../../lib/data/perfil-proprietario.ts", import.meta.url), "utf8"));
  assert.match(d, /identidadeCaf: identidade\?\.estado === "confirmada"/);
});
