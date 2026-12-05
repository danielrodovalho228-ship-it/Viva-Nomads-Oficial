/* Roda: node --test src/components/precos/e1330-simulador-uma-superficie.test.ts
  E1330 (ORDEM-DUET-1876) — o SimuladorBolso é correção VISUAL: um só degrau de superfície (o cartão do simulador; os
  fatos lá dentro não são cartões). ORDEM-DUET-1891: os campos ficam com a classe "input" da casa — a prova no Passo 8
  mostrou que ela existe (regra em linha no assistente; o E1333 leva-a para o CSS global). Nenhuma conta, valor ou regra
  muda: a trava confere também que a conta continua a sair das mesmas funções.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(join(process.cwd(), p), "utf8"));
const SIM = "src/components/precos/simulador-bolso.tsx";
/** Onde a regra da classe "input" vive: hoje em linha no assistente; o E1333 leva-a uma vez para o CSS global. */
const CASAS_DA_REGRA = ["src/app/globals.css", "src/app/(dashboard)/dashboard/imoveis/novo/page.tsx"];

test("S2 os três campos (valor, meses, imóveis) usam a classe input da casa, e a regra dela existe", () => {
  const f = ler(SIM);
  assert.equal((f.match(/className="input mt-1 w-full"/g) ?? []).length, 3, "CampoReais do valor, meses e imóveis");
  assert.doesNotMatch(f, /\bconst CAMPO\b|className=\{CAMPO\}/, "nenhuma classe de campo paralela");
  assert.doesNotMatch(f, /border-sage-200/, "nenhuma borda de campo própria do simulador");
  for (const id of ["bolso-valor", "bolso-meses", "bolso-imoveis"]) assert.ok(f.includes(`"${id}"`), id);
  const regra = CASAS_DA_REGRA.some((c) => /(^|[\s,}{`])\.input\s*\{[^}]*border:\s*2px solid var\(--color-line\)/m.test(readFileSync(join(process.cwd(), c), "utf8")));
  assert.ok(regra, "a regra .input (borda 2px da casa) existe no CSS global ou no assistente");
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
