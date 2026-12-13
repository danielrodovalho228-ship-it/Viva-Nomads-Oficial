/*
  Pista 3, mordida do #4661 (E1454 fatia 2, cabeça f05143411). Os testes do PR deixavam vivos:
   - na regra da época: a estadia máxima negativa aceite como prazo, e o "disponível até" no próprio dia da âncora ignorado;
   - no AbreFecha: o toque que só abre (nunca fecha), o alvo de 44 px e a marca data-aberto (o que o abrirAbreFecha da t2401
     e das outras specs lê) — o aberto à partida nunca era desenhado;
   - no calendário: a época sem o "disponível até" ou sem a estadia máxima, e o botão "Ver mais meses" que nunca aparece;
   - no perto: o botão só a partir da 8.ª linha (com 7 sumia), e o resumo com os nomes à vista em vez dos que estão atrás;
   - no Tem: o botão só a partir da 8.ª comodidade (com 7 a 7.ª sumia da página).
  Corre os .tsx reais pelo harness do PR (./e1454-render-harness/loader.mjs).
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type JSX } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SAMPLE_PROPERTIES } from "../../lib/properties.ts";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";
import { mesesDaEpoca } from "../../lib/anuncio/abre-fecha.ts";
import type { Property } from "../../lib/types.ts";

register("./e1454-render-harness/loader.mjs", import.meta.url);
const { AbreFecha } = await import("../ui/abre-fecha.tsx");
const { AmenitiesGrid } = await import("./amenities-grid.tsx");
const { PertoCategorias } = await import("./perto-categorias.tsx");

type C = (p: Record<string, unknown>) => JSX.Element | null;
const r = (C: unknown, p: Record<string, unknown>) => renderToStaticMarkup(h(C as C, p));
const ube003 = SAMPLE_PROPERTIES.find((p) => p.id === "ube-003")!;
const com = (o: Partial<Property>): Property => ({ ...ube003, ...o }) as Property;
const fonte = (f: string) => fonteSemComentarios(readFileSync(new URL(f, import.meta.url), "utf8"));

test("P3-A1 época: estadia máxima negativa vale o padrão; 'disponível até' no dia da âncora vale (dois meses)", () => {
  const padrao = mesesDaEpoca("2026-12-12").length;
  assert.ok(padrao > 2);
  assert.equal(mesesDaEpoca("2026-12-12", { maxDias: -30 }).length, padrao, "negativa não encurta a época");
  assert.equal(mesesDaEpoca("2026-12-12", { ate: "2026-12-12" }).length, 2, "até hoje: os dois à vista e mais nada");
});

test("P3-C1 AbreFecha: aberto à partida desenha aberto; o toque alterna; o alvo tem 44 px", () => {
  const html = r(AbreFecha, { titulo: "T", inicialAberto: true, children: h("p", null, "X") });
  assert.match(html, /data-aberto="sim"/);
  assert.match(html, /aria-expanded="true"/);
  assert.doesNotMatch(html, /\bhidden=""/);
  assert.match(r(AbreFecha, { titulo: "T", children: h("p", null, "X") }), /data-aberto="nao"/);
  const src = fonte("../ui/abre-fecha.tsx");
  assert.match(src, /onClick=\{\(\) => setAberto\(\(a\) => !a\)\}/, "o toque alterna (abre e fecha)");
  assert.match(src, /className="flex min-h-11 w-full/, "alvo de 44 px");
});

test("P3-K1 calendário: a época lê o 'disponível até' e a estadia máxima; 'Ver mais meses' aparece com mais de dois", () => {
  const src = fonte("./availability-calendar.tsx");
  assert.match(src, /mesesDaEpoca\(anchorStr, \{ ate: property\.availableUntil, maxDias: property\.maxPeriodDays \}\)/);
  // Asserção alterada (E1454 fatia 4, a isca): sem sessão o calendário fica atrás de "Entrar para ver as datas", e o
  // "Ver mais meses" só aparece a quem entrou; com sessão, a regra é a mesma (mais de dois meses).
  assert.match(src, /\{!isca && meses\.length > MESES_A_VISTA && \(/);
});

const item = (categoria: string, nome: string, m: number) => ({ categoria, tipo: null, nome, texto: `a ${m} m`, distanciaM: m });

test("P3-P1 perto: com 7 linhas o botão aparece, e o resumo diz o que está atrás dele", () => {
  const itens = [
    item("saude", "Hospital", 900), item("saude", "Farmácia", 400), item("educacao", "Escola", 1100),
    item("trabalho", "Coworking", 2100), item("mercado", "Supermercado", 350), item("mercado", "Padaria", 200),
    item("transporte", "Metrô", 1500),
  ];
  const html = r(PertoCategorias, { itens });
  assert.match(html, /data-testid="perto-ver-tudo"/);
  const botao = html.slice(html.indexOf('data-testid="perto-ver-tudo"'), html.indexOf("</button>", html.indexOf('data-testid="perto-ver-tudo"')));
  assert.match(botao, /Abre Metrô/);
  assert.doesNotMatch(botao, /Hospital/);
});

test("P3-M1 Tem: com 7 comodidades o botão aparece e a 7.ª está na lista completa", () => {
  const sete = ["Wi-Fi", "Mesa de trabalho", "Cozinha equipada", "Geladeira", "Micro-ondas", "Ar-condicionado", "Smart TV"];
  const html = r(AmenitiesGrid, { property: com({ amenities: sete }) });
  assert.match(html, /data-testid="comodidades-ver-todas"/);
  assert.match(html.slice(html.indexOf('data-testid="comodidades-lista-completa"')), /Smart TV/);
});
