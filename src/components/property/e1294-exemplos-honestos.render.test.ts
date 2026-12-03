/*
  E1294 (exemplos honestos) — prova de RENDERIZAÇÃO dos .tsx reais nos dois estados (sem imóvel real / com imóvel real).
  Só as bordas são dublês (e1294-render-harness/loader.mjs). O estado "sem real" não existe no laboratório (D1): é
  provado aqui.
   • R1: home sem real — sob o título dos atalhos, a linha "Contagens dos anúncios de exemplo" (constante literal), em
     tom de apoio, ligada à seção por aria-describedby, ANTES das contagens; as contagens continuam.
   • R2: home com real — sem a linha, sem aria-describedby.
   • R3: barra do celular num exemplo — sem real: sem "Ver imóveis reais", com o preço e a nota de exemplo (D2); com
     real: a saída para /buscar.
   • R4: calendário num exemplo — sem real: a explicação fica, a saída sai; com real: a saída para /buscar.
   • R5: folha de visita num exemplo (vídeo e presencial) — idem; e o cartão do exemplo no PropertyDetail lê haReal.
  Roda: node --test src/components/property/e1294-exemplos-honestos.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SAMPLE_PROPERTIES } from "../../lib/properties.ts";
import { TEXTO_ATALHOS_SO_EXEMPLOS } from "../../lib/busca/exemplos-e-pedido.ts";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

register("./e1294-render-harness/loader.mjs", import.meta.url);

const { AtalhosCategoria } = await import("../home/atalhos-categoria.tsx");
const { BarraFixaCelular } = await import("./barra-fixa-celular.tsx");
const { AvailabilityCalendar } = await import("./availability-calendar.tsx");
const { ExemploVisita } = await import("./visita-video.tsx");
const { barraFixaImovel } = await import("../../lib/barra-fixa-imovel.ts");

const EXEMPLO = SAMPLE_PROPERTIES.find((p) => p.id === "ube-003")!;
const noop = () => {};
const conta = (html: string, testid: string) => html.split(`data-testid="${testid}"`).length - 1;
const VER_REAIS = /<a href="\/buscar"[^>]*data-testid="([\w-]+-ver-reais)"[^>]*>Ver imóveis reais<\/a>/;

test("R1: home SEM imóvel real — a linha literal sob o título, apoio, aria-describedby, antes das contagens", () => {
  const html = renderToStaticMarkup(h(AtalhosCategoria, { imoveis: SAMPLE_PROPERTIES, haReal: false }));
  const linha = html.match(/<p id="([\w-]+)" class="([^"]*)" data-testid="atalhos-aviso-exemplo">([^<]*)<\/p>/);
  assert.ok(linha, "a linha de aviso aparece");
  assert.equal(linha[3], TEXTO_ATALHOS_SO_EXEMPLOS);
  assert.match(linha[2], /\btext-apoio\b/);
  assert.match(html, new RegExp(`<section [^>]*aria-describedby="${linha[1]}"`));
  assert.ok(html.indexOf('id="atalhos-titulo"') < html.indexOf('data-testid="atalhos-aviso-exemplo"'), "depois do título");
  assert.ok(html.indexOf('data-testid="atalhos-aviso-exemplo"') < html.indexOf('data-testid="atalho-total"'), "antes das contagens");
  assert.ok(conta(html, "atalho-total") > 0, "as contagens continuam");
});

test("R2: home COM imóvel real — sem a linha nem aria-describedby; as contagens seguem", () => {
  const html = renderToStaticMarkup(h(AtalhosCategoria, { imoveis: SAMPLE_PROPERTIES, haReal: true }));
  assert.equal(conta(html, "atalhos-aviso-exemplo"), 0);
  assert.doesNotMatch(html, /aria-describedby/);
  assert.doesNotMatch(html, new RegExp(TEXTO_ATALHOS_SO_EXEMPLOS));
  assert.ok(conta(html, "atalho-total") > 0);
});

const barra = barraFixaImovel({ monthlyPrice: EXEMPLO.monthlyPrice, exemplo: true, candidatouSe: false, hoje: "2026-12-03" });
const renderBarra = (haReal: boolean) =>
  renderToStaticMarkup(h(BarraFixaCelular, { barra, pending: false, onSolicitar: noop, onAgendarVisita: noop, haReal }));

test("R3: barra do celular num exemplo — sem real: só preço e nota (D2); com real: a saída para /buscar", () => {
  const sem = renderBarra(false);
  assert.equal(conta(sem, "barra-ver-reais"), 0);
  assert.doesNotMatch(sem, /Ver imóveis reais/);
  assert.equal(conta(sem, "barra-demo"), 1);
  assert.equal(conta(sem, "barra-total"), 1);
  assert.equal(conta(sem, "barra-solicitar"), 0, "o exemplo continua sem ações");
  const com = renderBarra(true);
  assert.equal(com.match(VER_REAIS)?.[1], "barra-ver-reais");
  assert.equal(conta(com, "barra-demo"), 1);
});

// A saída do exemplo vive no bloco da seleção (só aparece com datas escolhidas).
const SELECAO = { entrada: "2026-12-10", saida: "2027-02-10", pessoas: 1 };
const renderCal = (haReal: boolean) =>
  renderToStaticMarkup(h(AvailabilityCalendar, { property: EXEMPLO, selecao: SELECAO, onSelecao: noop, haReal }));

test("R4: calendário num exemplo — sem real: explicação sem saída; com real: a saída para /buscar", () => {
  const sem = renderCal(false);
  assert.equal(conta(sem, "calendario-exemplo"), 1, "a explicação fica");
  assert.equal(conta(sem, "calendario-exemplo-ver-reais"), 0);
  assert.doesNotMatch(sem, /Ver imóveis reais/);
  const com = renderCal(true);
  assert.equal(conta(com, "calendario-exemplo"), 1);
  assert.equal(com.match(VER_REAIS)?.[1], "calendario-exemplo-ver-reais");
});

test("R5: folha de visita num exemplo (vídeo e presencial) — sem real: como funciona sem saída; com real: a saída", () => {
  for (const prefixo of ["visita-video", "visita-presencial"]) {
    const sem = renderToStaticMarkup(h(ExemploVisita, { prefixo, comoFunciona: "x", haReal: false }));
    assert.equal(conta(sem, `${prefixo}-como-funciona`), 1);
    assert.equal(conta(sem, `${prefixo}-ver-reais`), 0);
    const com = renderToStaticMarkup(h(ExemploVisita, { prefixo, comoFunciona: "x", haReal: true }));
    assert.equal(com.match(VER_REAIS)?.[1], `${prefixo}-ver-reais`);
  }
});

const fonte = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));

test("R5: o PropertyDetail recebe haReal (obrigatório) e o passa às quatro saídas, nunca um literal", () => {
  const f = fonte("../../app/(public)/imoveis/[id]/property-detail.tsx");
  assert.match(f, /\n\s*haReal: boolean;/, "prop obrigatória");
  assert.match(f, /\{haReal && \(\s*<ButtonLink href="\/buscar"[^>]*data-testid="exemplo-ver-reais"/, "o cartão do exemplo");
  assert.match(f, /<BarraFixaCelular[\s\S]*?haReal=\{haReal\}[\s\S]*?\/>/);
  assert.match(f, /<AvailabilityCalendar[^>]*haReal=\{haReal\}/);
  assert.equal((f.match(/<Visita(?:Video|Presencial)\b[^>]*haReal=\{haReal\}/g) ?? []).length, (f.match(/<Visita(?:Video|Presencial)\b/g) ?? []).length);
  assert.doesNotMatch(f, /haReal=\{(?:true|false)\}/);
  const v = fonte("./visita-video.tsx");
  assert.equal((v.match(/<ExemploVisita\b[^>]*haReal=\{p\.haReal\}|<ExemploVisita\b[^>]*haReal=\{haReal\}/g) ?? []).length, (v.match(/<ExemploVisita\b/g) ?? []).length);
});
