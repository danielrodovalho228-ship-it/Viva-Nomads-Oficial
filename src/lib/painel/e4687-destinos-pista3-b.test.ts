/*
  Pista 3, 2.ª mordida do #4687 (cabeça 9c9fbb88). Mutantes que sobreviviam e um defeito na conta:
   • O14 (defeito): duas estadias que começam no MESMO dia (o contrato e a agenda importada da mesma reserva, uma mais
     comprida): o "Ocupada até" ficava no fim da mais curta. Conta: encadeia também a que começa no mesmo dia;
   • E1 a foto http:// (sem s) também é foto de verdade (a regra de Meus imóveis, hasPhoto);
   • C3 o "Anunciar outra casa" leva ao cadastro novo; C4 cada linha mostra o estado da casa;
   • EP5/EP6 a escolha conta as pendências reais SÓ dos rascunhos;
   • P5/P7 Meus imóveis: a leitura da ocupação que falha vira "nenhuma linha", e a casa sem linha fica sem linha.
  Roda: node --test src/lib/painel/e4687-destinos-pista3-b.test.ts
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

test("P3-O14: duas estadias que começam no mesmo dia: 'Ocupada até' o fim da mais comprida, em qualquer ordem", () => {
  const curta = ocupado("2026-11-09", "2026-12-20");
  const longa = ocupado("2026-11-09", "2027-02-08");
  for (const faixas of [[curta, longa], [longa, curta]]) {
    assert.match(linhaDaOcupacao(casa, faixas, HOJE) ?? "", /^Ocupada até 08\/02\/2027\. /);
  }
  // E a encostada à mais comprida continua a encadear.
  assert.match(linhaDaOcupacao(casa, [curta, longa, ocupado("2027-02-09", "2027-03-01")], HOJE) ?? "", /^Ocupada até 01\/03\/2027\. /);
});

test("P3-P5/P7: Meus imóveis: a leitura que falha não derruba a página, e casa sem linha fica sem linha", () => {
  const fonte = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/imoveis/page.tsx", "utf8"));
  assert.match(fonte, /lerOcupacao\([^;]*\{ desde \}\)\.catch\(\(\) => null\)/);
  assert.match(fonte, /if \(linha\) ocupacao\[p\.id\] = linha;\s*\n\s*\}/);
  assert.doesNotMatch(fonte, /Livre agora/);
});
