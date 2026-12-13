/*
  E1454 fatia 4 (12/12) — o desenho da barreira ("Deslogado: a isca" e "Logado: tudo aberto" no mockup do celular).
  Prova de RENDERIZAÇÃO dos .tsx reais (harness da fatia 1):
   • B1 a barreira (BarreiraLogin): o que está atrás fica desfocado, fora da leitura (aria-hidden) e sem toque (inert);
     por baixo, o botão "Entrar…" (secundário: o primário da página continua a ser "Pedir para morar") que leva ao
     /auth com a volta interna, o resumo do que está atrás e "você volta exatamente aqui";
   • B2 perto: duas categorias abertas; a partir da 3.ª, atrás do login, com "Entrar para ver tudo";
   • B3 avaliações: a mais recente aberta; as outras atrás de "Entrar para ler as avaliações"; a nota e a contagem
     continuam à vista;
   • B4 com sessão (isca = null): tudo aberto, como na fatia 2/3, sem nenhuma barreira;
   • B5 calendário: os dias atrás de "Entrar para ver as datas" (fonte do componente);
   • B6 cartão suave: "Agora não" do mesmo tamanho que "Entrar", sem fechar a página nem esconder o preço.
  Roda: node --test src/components/property/e1454-fatia4.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type JSX } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { ItemPerto } from "../../lib/anuncio/proximidades.ts";
import { SAMPLE_PROPERTIES } from "../../lib/properties.ts";
import type { Property, Review } from "../../lib/types.ts";
import { TEXTOS_ISCA } from "../../lib/anuncio/isca.ts";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

register("./e1454-render-harness/loader.mjs", import.meta.url);

const { BarreiraLogin } = await import("../ui/barreira-login.tsx");
const { PertoCategorias } = await import("./perto-categorias.tsx");
const { Reviews } = await import("./reviews.tsx");
const { CartaoSuave } = await import("./cartao-suave.tsx");

type C = (p: Record<string, unknown>) => JSX.Element | null;
const r = (C: unknown, p: Record<string, unknown>) => renderToStaticMarkup(h(C as C, p));
const esc = (s: string) => renderToStaticMarkup(h("span", null, s)).slice(6, -7);
const item = (nome: string, categoria: string, tipo: string | null, distanciaM: number): ItemPerto =>
  ({ nome, categoria, tipo, distanciaM, texto: `a ${distanciaM} m` }) as ItemPerto;
const PERTO: ItemPerto[] = [
  item("Hospital", "saude", "hospital", 900),
  item("Farmácia", "saude", "farmacia", 400),
  item("Escola", "educacao", "escola", 600),
  item("Supermercado", "mercado", "mercado", 350),
];
const ISCA = { href: "/auth?redirect=%2Fimoveis%2Fube-003#localizacao" };

/** O pedaço desfocado (aria-hidden + inert) e o que vem depois dele. */
function barreira(html: string) {
  const m = html.match(/<div[^>]*data-testid="barreira-fechado"[^>]*>/);
  assert.ok(m, "falta o pedaço atrás do login");
  assert.match(m![0], /aria-hidden="true"/);
  assert.match(m![0], /inert=""/);
  assert.match(m![0], /blur/);
  const i = html.indexOf(m![0]);
  const fim = html.indexOf('data-testid="barreira-entrar"');
  return { antes: html.slice(0, i), fechado: html.slice(i, fim), depois: html.slice(fim) };
}

test("B1: a barreira — desfocada, fora da leitura e do toque; 'Entrar…' secundário com a volta interna e o resumo", () => {
  const html = r(BarreiraLogin, { href: ISCA.href, titulo: "Entrar para ver tudo", resumo: "Atrás do login: mais 2 lugares (Saúde).", children: h("p", null, "ESCONDIDO") });
  const { fechado, depois } = barreira(html);
  assert.ok(fechado.includes("ESCONDIDO"));
  const botao = depois.match(/<a[^>]*data-testid="barreira-entrar"[^>]*>/) ?? html.match(/<a[^>]*data-testid="barreira-entrar"[^>]*>/);
  assert.ok(botao);
  assert.match(botao![0], /href="\/auth\?redirect=%2Fimoveis%2Fube-003#localizacao"/);
  assert.doesNotMatch(botao![0], /data-cta="primary"/, "o primário da página é o Pedir para morar");
  assert.ok(html.includes(">Entrar para ver tudo<"));
  assert.ok(html.includes(esc("Atrás do login: mais 2 lugares (Saúde).")));
  assert.ok(html.includes(esc(TEXTOS_ISCA.volta)));
});

test("B2: perto — duas categorias abertas, a partir da 3.ª atrás do login com o resumo verdadeiro", () => {
  const html = r(PertoCategorias, { itens: PERTO, motivos: null, isca: ISCA });
  const { antes, fechado } = barreira(html);
  assert.match(antes, /Hospital/);
  assert.match(antes, /Escola/);
  assert.doesNotMatch(antes, /Supermercado/);
  assert.match(fechado, /Supermercado/);
  assert.ok(html.includes(">Entrar para ver tudo<"));
  assert.ok(html.includes(esc("Atrás do login: mais 1 lugar (Mercado).")));
  // Com a barreira não há "Ver tudo o que tem por perto": o resto está atrás do login.
  assert.doesNotMatch(html, /perto-ver-tudo/);
  // Por motivo também: o corte é na 3.ª categoria da ordem do bloco.
  const porMotivo = r(PertoCategorias, { itens: PERTO, motivos: ["mudanca_familiar"], isca: ISCA });
  const b = barreira(porMotivo);
  assert.match(b.antes, /Para o seu motivo/);
  assert.match(b.antes, /Supermercado/);
  assert.match(b.antes, /Escola/);
  assert.match(b.fechado, /Hospital/);
});

const ube003 = SAMPLE_PROPERTIES.find((p) => p.id === "ube-003")!;
const rev = (author: string, date: string): Review => ({ id: author, author, date, rating: 5, comment: `Texto de ${author}.` }) as unknown as Review;
const comAvaliacoes = { ...ube003, rating: 4.5, reviews: [rev("Jorge A.", "2025-10-01"), rev("Fernanda M.", "2026-01-10"), rev("Rita P.", "2025-06-01")] } as Property;

test("B3: avaliações — a mais recente aberta, as outras atrás do login; a nota e a contagem à vista", () => {
  const html = r(Reviews, { property: comAvaliacoes, isca: { href: "/auth?redirect=%2Fimoveis%2Fube-003#avaliacoes" } });
  const { antes, fechado } = barreira(html);
  assert.match(antes, /4,5 · 3/);
  assert.match(antes, /Fernanda M\./);
  assert.doesNotMatch(antes, /Jorge A\./);
  assert.match(fechado, /Jorge A\./);
  assert.match(fechado, /Rita P\./);
  assert.ok(html.includes(">Entrar para ler as avaliações<"));
  assert.ok(html.includes(esc("Atrás do login: mais 2 avaliações, com o texto completo.")));
  assert.doesNotMatch(html, /avaliacoes-ver-todas/);
});

test("B4: com sessão (isca = null) — tudo aberto, sem barreira", () => {
  assert.doesNotMatch(r(PertoCategorias, { itens: PERTO, motivos: null, isca: null }), /barreira-/);
  const rev3 = r(Reviews, { property: comAvaliacoes, isca: null });
  assert.doesNotMatch(rev3, /barreira-/);
  assert.match(rev3, /avaliacoes-ver-todas/);
});

test("B5: calendário — os dias atrás de 'Entrar para ver as datas' quando há isca; a página passa a isca às três secções", () => {
  const c = fonteSemComentarios(readFileSync(new URL("./availability-calendar.tsx", import.meta.url), "utf8"));
  assert.match(c, /isca \? \(\s*<BarreiraLogin[\s\S]{0,300}titulo="Entrar para ver as datas"[\s\S]{0,200}resumo=\{TEXTOS_ISCA\.calendario\}/);
  const p = fonteSemComentarios(readFileSync(new URL("../../app/(public)/imoveis/[id]/property-detail.tsx", import.meta.url), "utf8"));
  assert.match(p, /<LocationNearby property=\{property\} isca=\{semLogin \? \{ href: urlEntrarVoltandoAqui\(property\.id, "localizacao"\) \} : null\} \/>/);
  assert.match(p, /isca=\{semLogin \? \{ href: urlEntrarVoltandoAqui\(property\.id, "disponibilidade"\) \} : null\}/);
  assert.match(p, /<Reviews property=\{property\} isca=\{semLogin \? \{ href: urlEntrarVoltandoAqui\(property\.id, "avaliacoes"\) \} : null\} \/>/);
  // O cartão suave só para quem não está logado (se a pessoa entra na mesma página, ele some).
  assert.match(p, /\{semLogin && cartaoSuave && \(\s*<div[^>]*>\s*<CartaoSuave /);
});

test("B6: cartão suave — 'Entrar' e 'Agora não' lado a lado, do mesmo tamanho; nada de modal", () => {
  const html = r(CartaoSuave, { href: "/auth?redirect=%2Fimoveis%2Fube-003", onFechar: () => {} });
  assert.match(html, /data-testid="cartao-suave"/);
  assert.doesNotMatch(html, /role="dialog"|aria-modal/);
  const entrar = html.match(/<a[^>]*data-testid="cartao-suave-entrar"[^>]*>/)![0];
  const fechar = html.match(/<button[^>]*data-testid="cartao-suave-fechar"[^>]*>/)![0];
  const cls = (s: string) => (s.match(/class="([^"]*)"/)?.[1] ?? "").split(/\s+/).filter((c) => /^(h-|min-h-|px-|text-(sm|base|xs)$)/.test(c)).sort();
  assert.deepEqual(cls(entrar), cls(fechar), "mesmo tamanho");
  // Mesmo peso: nenhum dos dois é o primário (o primário da página é o "Pedir para morar"); as classes de cor iguais.
  const cor = (s: string) => (s.match(/class="([^"]*)"/)?.[1] ?? "").split(/\s+/).filter((c) => /^(bg-|border-|text-(?!sm|base|xs))/.test(c)).sort();
  assert.deepEqual(cor(entrar), cor(fechar), "mesmo peso");
  assert.ok(html.includes(">Agora não<"));
  assert.match(entrar, /href="\/auth\?redirect=%2Fimoveis%2Fube-003"/);
});
