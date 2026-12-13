/*
  Pista 3, mordida do #4687 (E1425, destinos do menu: telas 6 e 7). Mutantes que sobreviviam às travas do PR:
   • O1 o último dia da estadia ainda é "Ocupada" (o fim da faixa conta);
   • O3 uma estadia mais curta DENTRO da atual não encurta o "Ocupada até";
   • O5 as faixas fora de ordem: o encadeamento das encostadas não depende da ordem de chegada;
   • O7 o "hoje" é o dia de Brasília (às 23h de Brasília já é amanhã em UTC);
   • P2/P3 a página passa as faixas DAQUELA casa e lê "desde hoje" no dia de Brasília;
   • EP2 a escolha conta a qualificação do rascunho, como Meus imóveis (E498);
   • T2 cada linha da escolha leva ao destino DAQUELA casa.
  Roda: node --test src/lib/painel/e4687-destinos-pista3.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { hrefPassoDoRascunho } from "../anuncio/destino-pendencia.ts";
import { linhaDaOcupacao } from "./ocupacao-meus-imoveis.ts";
import { linhasDaEscolha, type CasaDaEscolha } from "./escolher-casa.ts";

register("./e1425-harness/loader.mjs", import.meta.url);
const { EscolherCasa } = await import("../../components/painel/escolher-casa.tsx");

const HOJE = new Date("2026-12-12T15:00:00Z");
const casa = { availableFrom: "2026-01-01", minPeriodDays: 30 };
const ocupado = (inicio: string, fim: string) => ({ inicio, fim, tipo: "ocupado" as const });

test("P3-O1: no último dia da estadia a casa ainda está ocupada", () => {
  assert.match(linhaDaOcupacao(casa, [ocupado("2026-11-09", "2026-12-12")], HOJE) ?? "", /^Ocupada até 12\/12\/2026\. /);
});

test("P3-O3: uma estadia mais curta dentro da atual não encurta o 'Ocupada até'", () => {
  const faixas = [ocupado("2026-11-09", "2027-02-08"), ocupado("2026-12-10", "2026-12-20")];
  assert.match(linhaDaOcupacao(casa, faixas, HOJE) ?? "", /^Ocupada até 08\/02\/2027\. /);
});

test("P3-O5: faixas fora de ordem: as encostadas encadeiam até ao fim da última", () => {
  const faixas = [ocupado("2027-03-02", "2027-04-01"), ocupado("2027-02-09", "2027-03-01"), ocupado("2026-11-09", "2027-02-08")];
  assert.match(linhaDaOcupacao(casa, faixas, HOJE) ?? "", /^Ocupada até 01\/04\/2027\. /);
});

test("P3-O7: às 23h de Brasília o 'hoje' ainda é o dia de Brasília (não o de UTC)", () => {
  const noite = new Date("2026-12-13T02:00:00Z"); // 12/12, 23h em Brasília
  assert.match(linhaDaOcupacao(casa, [ocupado("2026-11-09", "2026-12-12")], noite) ?? "", /^Ocupada até 12\/12\/2026\. /);
});

test("P3-P2/P3: Meus imóveis lê desde o dia de Brasília e passa as faixas daquela casa", () => {
  const fonte = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/imoveis/page.tsx", "utf8"));
  assert.match(fonte, /const desde = new Intl\.DateTimeFormat\("en-CA", \{ timeZone: "America\/Sao_Paulo",/);
  assert.match(fonte, /lerOcupacao\([^;]*\{ desde \}\)/);
  assert.match(fonte, /linhaDaOcupacao\(p, faixas\.get\(p\.id\) \?\? \[\], hoje\)/);
});

test("P3-EP2: a escolha conta a qualificação do rascunho, como Meus imóveis", () => {
  const fonte = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/imoveis/editar/page.tsx", "utf8"));
  assert.match(fonte, /prontidaoDosImoveis\(supabase, user\.id, rascunhos, \{ qualificacaoDoRascunho: true \}\)/);
});

test("P3-T2: cada linha da escolha leva ao destino daquela casa", () => {
  const c = (x: Partial<CasaDaEscolha> & { id: string }): CasaDaEscolha => ({ title: "Casa", status: "active", totalPorMes: 3600, ...x });
  const html = renderToStaticMarkup(h(EscolherCasa, { linhas: linhasDaEscolha([c({ id: "a1" }), c({ id: "r1", status: "draft" })], {}) }));
  const hrefs = [...html.matchAll(/<a [^>]*>/g)].map((m) => m[0]).filter((a) => a.includes('data-testid="escolher-casa-linha"')).map((a) => /href="([^"]+)"/.exec(a)?.[1]);
  assert.deepEqual(hrefs, ["/dashboard/imoveis/a1/editar", hrefPassoDoRascunho("r1")]);
});
