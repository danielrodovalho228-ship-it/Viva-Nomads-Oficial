/*
  Pista 3, remordida do #4687 (cabeça 011c3174): na junção (opção B) a tela 6 ficou a da main (lib/menu-unico/escolher-casa
  + imoveis/editar/page.tsx) e as travas da tela 6 do #4687 saíram com o módulo dele. Mutantes que sobreviviam às travas da main:
   • E1 foto http:// (sem s) também é foto de verdade (a regra do cartão de Meus imóveis);
   • EP2 a prontidão conta a qualificação do rascunho (E498), como Meus imóveis;
   • EP3 a foto da linha é a 1.ª do anúncio; EP4 o valor é o mensal do cartão (precoDoImovel);
   • EP5 o rascunho mostra o total REAL do que falta; EP7 a prontidão que falha não derruba a tela;
   • C4 cada linha mostra o apoio (o estado da casa).
  Roda: node --test src/lib/menu-unico/e1427-escolher-casa-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { linhasDaEscolha, type CasaDoDono } from "./escolher-casa.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const PAGINA = fonteSemComentarios(readFileSync(join(RAIZ, "src/app/(dashboard)/dashboard/imoveis/editar/page.tsx"), "utf8"));

const casa = (c: Partial<CasaDoDono> & Pick<CasaDoDono, "id" | "status">): CasaDoDono => ({
  title: `Casa ${c.id}`, mensal: 3600, foto: null, faltam: null, continuar: `/dashboard/imoveis/novo?draft=${c.id}`, ...c,
});

test("P3-E1: foto http:// (sem s) é foto de verdade, como no cartão de Meus imóveis", () => {
  const [l] = linhasDaEscolha([casa({ id: "a1", status: "active", foto: "http://cdn.exemplo/t.jpg" })]);
  assert.equal(l.foto, "http://cdn.exemplo/t.jpg");
});

test("P3-EP2/EP7: a prontidão conta a qualificação do rascunho e, se falhar, a tela abre sem a contagem", () => {
  assert.match(PAGINA, /prontidaoDosImoveis\(supabase, user\.id, imoveis\.map\(\(p\) => p\.id\), \{ qualificacaoDoRascunho: true \}\)\.catch\(\(\) => null\)/);
});

test("P3-EP3/EP4/EP5: a foto é a 1.ª do anúncio, o valor é o mensal do cartão e o rascunho leva o total real do que falta", () => {
  assert.match(PAGINA, /foto: p\.photos\[0\] \?\? null,/);
  assert.match(PAGINA, /mensal: precoDoImovel\(p\)\.mensal,/);
  assert.match(PAGINA, /faltam: pend \? pend\.total : null,/);
});

test("P3-C4: cada linha mostra o apoio (o estado da casa)", () => {
  assert.match(PAGINA, /<LinhaDoFim href=\{l\.href\} rotulo=\{l\.rotulo\} apoio=\{l\.apoio\} valor=\{l\.valor\}/);
});
