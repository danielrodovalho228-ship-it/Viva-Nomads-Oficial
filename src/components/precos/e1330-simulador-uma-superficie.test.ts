/* Roda: node --test src/components/precos/e1330-simulador-uma-superficie.test.ts
  E1330 (ORDEM-DUET-1876) — o SimuladorBolso é correção VISUAL: um só degrau de superfície (o cartão do simulador; os
  fatos lá dentro não são cartões) e campos com a borda da casa (a classe "input" não existe no CSS — o campo ficava sem
  borda). Nenhuma conta, valor ou regra muda: a trava confere também que a conta continua a sair das mesmas funções.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(join(process.cwd(), p), "utf8"));
const SIM = "src/components/precos/simulador-bolso.tsx";
/** A classe de campo da casa (a mesma de aceitar-pedido.tsx e das telas de cadastro: borda sage-200, raio lg). */
const CAMPO_DA_CASA = "mt-1 w-full rounded-lg border border-sage-200 px-3 py-2 text-base";

test("S1 a classe 'input' não existe no CSS da casa, e o simulador não a usa", () => {
  const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
  assert.doesNotMatch(css, /(^|[\s,}])\.input\b/m, "se um dia existir, esta trava pede revisão");
  assert.doesNotMatch(ler(SIM), /["\s]input[\s"]/, "nenhum className com a classe 'input'");
});

test("S2 os três campos (valor, meses, imóveis) usam a classe de campo da casa", () => {
  const f = ler(SIM);
  assert.match(f, new RegExp(`const CAMPO = "${CAMPO_DA_CASA}";`));
  assert.equal((f.match(/className=\{CAMPO\}/g) ?? []).length, 3, "CampoReais do valor, meses e imóveis");
  for (const id of ["bolso-valor", "bolso-meses", "bolso-imoveis"]) assert.ok(f.includes(`"${id}"`), id);
});

test("S3 um só degrau de superfície: só a secção é cartão; os fatos e a taxa negociável não têm borda nem fundo", () => {
  const f = ler(SIM);
  const comBorda = [...f.matchAll(/className=(?:"([^"]*)"|\{cn\("([^"]*)")/g)].map((m) => m[1] ?? m[2]).filter((c) => /\bborder\b|\bborder-/.test(c));
  assert.deepEqual(comBorda, ["rounded-xl border border-line bg-white p-4 sm:p-8"], "só o cartão da secção tem borda");
  assert.doesNotMatch(f, /<dl className="[^"]*\b(rounded|bg-|shadow|p-\d)/, "os fatos não são cartões");
});

test("S4 a conta não muda: as mesmas funções e os mesmos testids", () => {
  const f = ler(SIM);
  assert.match(f, /const b = calcularBolso\(valor, Number\(meses\), Number\(imoveis\)\);/);
  assert.match(f, /contaDoPeriodo\(p\.campos, Number\(meses\), p\.taxa\)/);
  assert.match(f, /blocosBolsoPeriodo\(conta\)/);
  assert.match(f, /const \[recebe, taxa\] = blocosBolso\(b, valor, Number\(meses\)\);/);
  for (const id of ["bolso-recebe", "bolso-taxa", "bolso-negociavel", "bolso-resultado", "bolso-aviso-brutos"]) assert.ok(f.includes(id), id);
});
