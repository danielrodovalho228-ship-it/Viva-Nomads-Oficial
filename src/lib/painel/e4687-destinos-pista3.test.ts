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
  Junção com a main pós-#4618 (decisão do Gerente, opção B, 13/12): a tela 6 fica a da main (lib/menu-unico/escolher-casa);
  as travas da escolha da casa deste ficheiro saíram com o módulo do #4687. Ficam as da tela 7.
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { linhaDaOcupacao } from "./ocupacao-meus-imoveis.ts";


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
