/*
  Pista 3 (mordida do #4669, E1454 fatia 4, 12/12): travas para os mutantes que os testes do PR deixavam vivos.
   • P3-M1/M2 perto com motivo e sem sessão: o corte conta as categorias DO MAPA (Farmácia ≠ Saúde), e o lugar do motivo
     que fica atrás do login continua no grupo "Para o seu motivo" do pedaço fechado;
   • P3-M3 o resumo do que está atrás diz as categorias do mapa pelo nome ("Farmácia"), não a chave nem "Saúde";
   • P3-R1 com uma avaliação só, não há barreira vazia;
   • P3-F1/F2 a fiação (lida como texto): sem sessão, o calendário não abre "Ver mais meses" por baixo da barreira; o
     cartão suave conta os anúncios só sem sessão, guarda a contagem e o "Agora não", e ignora um "fechado" ilegível.
  Roda: node --test src/components/property/e4669-isca-pista3.render.test.ts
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
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

register("./e1454-render-harness/loader.mjs", import.meta.url);

const { PertoCategorias } = await import("./perto-categorias.tsx");
const { Reviews } = await import("./reviews.tsx");

type C = (p: Record<string, unknown>) => JSX.Element | null;
const r = (C: unknown, p: Record<string, unknown>) => renderToStaticMarkup(h(C as C, p));
const item = (nome: string, categoria: string, tipo: string | null, distanciaM: number): ItemPerto =>
  ({ nome, categoria, tipo, distanciaM, texto: `a ${distanciaM} m` }) as ItemPerto;
const ISCA = { href: "/auth?redirect=%2Fimoveis%2Fube-003#localizacao" };
const fechado = (html: string) => html.slice(html.indexOf('data-testid="barreira-fechado"'), html.indexOf('data-testid="barreira-entrar"'));
const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(rel, import.meta.url), "utf8"));

test("P3-M1/M2 tratamento médico: Farmácia e Hospital abertos; o Ônibus (3.ª categoria do mapa) fecha, no grupo do motivo", () => {
  const itens = [item("Farmácia", "saude", "farmacia", 100), item("Hospital", "saude", "hospital", 200), item("Ônibus", "transporte", "onibus", 300), item("Escola", "educacao", "escola", 150)];
  const html = r(PertoCategorias, { itens, motivos: ["tratamento_medico"], isca: ISCA });
  const f = fechado(html);
  assert.match(f, /Ônibus/, "o 3.º grupo do mapa fecha");
  assert.doesNotMatch(html.slice(0, html.indexOf('data-testid="barreira-fechado"')), /Ônibus/);
  const grupoMotivo = f.slice(f.indexOf('data-testid="perto-motivo-grupo-fechado"'), f.indexOf('data-testid="perto-tambem-grupo-fechado"'));
  assert.match(grupoMotivo, /Ônibus/, "o lugar do motivo fica em 'Para o seu motivo'");
  assert.doesNotMatch(grupoMotivo, /Escola/);
});

test("P3-M3 o resumo atrás do login diz as categorias do mapa pelo nome", () => {
  const itens = [item("Coworking", "trabalho", "coworking", 100), item("Academia", "saude", "academia", 200), item("Ônibus", "transporte", "onibus", 300), item("Farmácia", "saude", "farmacia", 150)];
  const html = r(PertoCategorias, { itens, motivos: ["trabalho_remoto"], isca: ISCA });
  assert.match(html, /Atrás do login: mais 2 lugares \(Transporte e Farmácia\)\./);
});

test("P3-R1 com uma avaliação só, a mais recente fica aberta e não há barreira", () => {
  const ube003 = SAMPLE_PROPERTIES.find((p) => p.id === "ube-003")!;
  const uma = { ...ube003, rating: 5, reviews: [{ id: "a", author: "Jorge A.", date: "2026-01-10", rating: 5, comment: "Texto de Jorge." } as unknown as Review] } as Property;
  const html = r(Reviews, { property: uma, isca: { href: "/auth?redirect=%2Fimoveis%2Fube-003#avaliacoes" } });
  assert.match(html, /Texto de Jorge\./);
  assert.doesNotMatch(html, /barreira-avaliacoes/);
});

test("P3-F1 sem sessão, o calendário não abre 'Ver mais meses' por baixo da barreira", () => {
  assert.match(ler("./availability-calendar.tsx"), /\{!isca && meses\.length > MESES_A_VISTA && \(/);
});

test("P3-F2 o cartão suave: só sem sessão, guarda os vistos e o 'Agora não', ignora um 'fechado' ilegível", () => {
  const p = ler("../../app/(public)/imoveis/[id]/property-detail.tsx");
  assert.match(p, /if \(!semLogin\) return;\s*try \{/);
  assert.match(p, /ls\.setItem\(CHAVE_VISTOS, JSON\.stringify\(vistos\)\);/);
  assert.match(p, /window\.localStorage\.setItem\(CHAVE_CARTAO_FECHADO, String\(Date\.now\(\)\)\);/);
  assert.match(p, /Number\.isFinite\(fechado\) && fechado > 0 \? fechado : null/);
});
