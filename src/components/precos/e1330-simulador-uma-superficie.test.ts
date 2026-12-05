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

/** ORDEM-DUET-1897: moldura e superfície — borda, anel, contorno, sombra, fundo e canto arredondado (com ou sem variante). */
const MOLDURA = /^(?:[a-z0-9-]+:)*!?-?(?:border|ring|outline|shadow|bg-|rounded)/;
/** Todos os literais de texto da fonte ("…", '…', `…`): apanha os argumentos de cn em qualquer posição, ternários e constantes. */
function literais(f: string): string[] {
  return [...f.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? "");
}
const molduras = (lits: string[]) => lits.flatMap((l) => l.split(/[\s${}]+/)).filter((t) => MOLDURA.test(t));
const CARTAO = "rounded-xl border border-line bg-white p-4 sm:p-8";

test("S3 um só degrau de superfície: na subárvore da secção, só o cartão da secção tem moldura ou superfície", () => {
  const f = ler(SIM);
  assert.match(f, /<section[^>]*\sclassName=\{cn\("rounded-xl border border-line bg-white p-4 sm:p-8", p\.className\)\}/, "o cartão é a própria secção, sem mais argumentos");
  const lits = literais(f);
  assert.equal(lits.filter((l) => l === CARTAO).length, 1, "a classe do cartão aparece uma vez só");
  assert.deepEqual(molduras(lits.filter((l) => l !== CARTAO)), [], "nenhum outro elemento (fato, dt, dd, grupo, campo) tem border, ring, outline, shadow, bg- ou rounded");
  assert.doesNotMatch(f, /style=\{\{[^}]*\b(border|background|boxShadow|outline|borderRadius)/, "nem por estilo em linha");
  assert.deepEqual(molduras(literais(ler("src/components/ui/campo-reais.tsx"))), [], "o CampoReais, renderizado dentro da secção, também não");
});

test("S4 a conta não muda: as mesmas funções e os mesmos testids", () => {
  const f = ler(SIM);
  assert.match(f, /const b = calcularBolso\(valor, Number\(meses\), Number\(imoveis\)\);/);
  assert.match(f, /contaDoPeriodo\(p\.campos, Number\(meses\), p\.taxa\)/);
  assert.match(f, /blocosBolsoPeriodo\(conta\)/);
  assert.match(f, /const \[recebe, taxa\] = blocosBolso\(b, valor, Number\(meses\)\);/);
  for (const id of ["bolso-recebe", "bolso-taxa", "bolso-negociavel", "bolso-resultado", "bolso-aviso-brutos"]) assert.ok(f.includes(id), id);
});
