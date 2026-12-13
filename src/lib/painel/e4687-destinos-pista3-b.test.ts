/*
  Pista 3, 2.ª mordida do #4687 (cabeça 9c9fbb88). Mutantes que sobreviviam e um defeito na conta:
   • O14 (defeito): duas estadias que começam no MESMO dia (o contrato e a agenda importada da mesma reserva, uma mais
     comprida): o "Ocupada até" ficava no fim da mais curta. Conta: encadeia também a que começa no mesmo dia;
   • E1 a foto http:// (sem s) também é foto de verdade (a regra de Meus imóveis, hasPhoto);
   • C3 o "Anunciar outra casa" leva ao cadastro novo; C4 cada linha mostra o estado da casa;
   • EP5/EP6 a escolha conta as pendências reais SÓ dos rascunhos;
   • P5/P7 Meus imóveis: a leitura da ocupação que falha vira "nenhuma linha", e a casa sem linha fica sem linha.
  Roda: node --test src/lib/painel/e4687-destinos-pista3-b.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { linhaDaOcupacao } from "./ocupacao-meus-imoveis.ts";
import { HREF_ANUNCIAR_OUTRA, linhasDaEscolha, type CasaDaEscolha } from "./escolher-casa.ts";

register("./e1425-harness/loader.mjs", import.meta.url);
const { EscolherCasa } = await import("../../components/painel/escolher-casa.tsx");

const HOJE = new Date("2026-12-12T15:00:00Z");
const casa = { availableFrom: "2026-01-01", minPeriodDays: 30 };
const ocupado = (inicio: string, fim: string) => ({ inicio, fim, tipo: "ocupado" as const });
const c = (x: Partial<CasaDaEscolha> & { id: string }): CasaDaEscolha => ({ title: "Casa", status: "active", totalPorMes: 3600, ...x });

test("P3-O14: duas estadias que começam no mesmo dia: 'Ocupada até' o fim da mais comprida, em qualquer ordem", () => {
  const curta = ocupado("2026-11-09", "2026-12-20");
  const longa = ocupado("2026-11-09", "2027-02-08");
  for (const faixas of [[curta, longa], [longa, curta]]) {
    assert.match(linhaDaOcupacao(casa, faixas, HOJE) ?? "", /^Ocupada até 08\/02\/2027\. /);
  }
  // E a encostada à mais comprida continua a encadear.
  assert.match(linhaDaOcupacao(casa, [curta, longa, ocupado("2027-02-09", "2027-03-01")], HOJE) ?? "", /^Ocupada até 01\/03\/2027\. /);
});

test("P3-E1: foto http:// (sem s) é foto de verdade, como em Meus imóveis", () => {
  const [l] = linhasDaEscolha([c({ id: "a1", foto: "http://cdn.exemplo/t.jpg" })], {});
  assert.equal(l.foto, "http://cdn.exemplo/t.jpg");
});

test("P3-C3/C4: a tela mostra o estado de cada casa e o 'Anunciar outra casa' leva ao cadastro novo", () => {
  const html = renderToStaticMarkup(h(EscolherCasa, { linhas: linhasDaEscolha([c({ id: "a1" }), c({ id: "p1", status: "paused" })], {}) }));
  assert.match(html, /Anúncio ativo · R\$\s?3\.600\/mês/);
  assert.match(html, /Anúncio pausado · R\$\s?3\.600\/mês/);
  const anunciar = [...html.matchAll(/<a [^>]*data-testid="escolher-casa-anunciar"[^>]*>/g)].map((m) => /href="([^"]+)"/.exec(m[0])?.[1]);
  assert.deepEqual(anunciar, [HREF_ANUNCIAR_OUTRA]);
  assert.equal(HREF_ANUNCIAR_OUTRA, "/dashboard/imoveis/novo");
});

test("P3-EP5/EP6: a escolha lê a prontidão só dos rascunhos e passa o total real de pendências", () => {
  const fonte = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/imoveis/editar/page.tsx", "utf8"));
  assert.match(fonte, /const rascunhos = properties\.filter\(\(p\) => p\.status === "draft"\)\.map\(\(p\) => p\.id\)/);
  assert.match(fonte, /pendencias\[id\] = \{ total: p\.total, primeiraEtapa: p\.primeiraEtapa \}/);
});

test("P3-P5/P7: Meus imóveis: a leitura que falha não derruba a página, e casa sem linha fica sem linha", () => {
  const fonte = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/imoveis/page.tsx", "utf8"));
  assert.match(fonte, /lerOcupacao\([^;]*\{ desde \}\)\.catch\(\(\) => null\)/);
  assert.match(fonte, /if \(linha\) ocupacao\[p\.id\] = linha;\s*\n\s*\}/);
  assert.doesNotMatch(fonte, /Livre agora/);
});
