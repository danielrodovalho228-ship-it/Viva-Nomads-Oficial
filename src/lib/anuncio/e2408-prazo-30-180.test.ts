/*
  E2408 — a trava dos 30 a 180 dias no ANÚNCIO (decisão do Daniel). O furo: createProperty e updateProperty gravavam
  min_period_days/max_period_days sem conferir o intervalo, e o editor do anúncio publicado tinha campos numéricos livres
  (7 ou 365 passavam). Mede:
   1. a regra pura (erroPrazoDoAnuncio): 7 e 365 recusados; 30 a 180 aceites; a máxima vazia = sem limite escrito;
   2. as DUAS escritas do servidor chamam a regra e devolvem o erro ANTES de gravar (o mutante que tire a chamada falha aqui);
   3. o editor deixou os campos numéricos livres e usa os mesmos cartões do assistente.
  Roda: node --test src/lib/anuncio/e2408-prazo-30-180.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  MSG_PRAZO_MAXIMO,
  MSG_PRAZO_MAX_MENOR,
  MSG_PRAZO_MINIMO,
  OPCOES_DURACAO_MAXIMA,
  OPCOES_DURACAO_MINIMA,
  erroPrazoDoAnuncio,
} from "./prazo-anuncio.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

test("regra: estadia mínima de 7 dias é recusada (e 29, 0, 181, 365, fracção, texto, vazia)", () => {
  for (const min of [7, 29, 0, -30, 181, 365, 30.5, "abc", "", null, undefined, Number.NaN]) {
    assert.equal(erroPrazoDoAnuncio(min, null), MSG_PRAZO_MINIMO, `mínima ${String(min)}`);
  }
});

test("regra: estadia máxima de 365 dias é recusada (e 7, 29, 181, fracção)", () => {
  for (const max of [365, 7, 29, 181, 90.5, "abc"]) {
    assert.equal(erroPrazoDoAnuncio(30, max), MSG_PRAZO_MAXIMO, `máxima ${String(max)}`);
  }
});

test("regra: as bordas 30 e 180 valem; a máxima vazia (null, undefined, 0, '') vale como sem limite escrito", () => {
  assert.equal(erroPrazoDoAnuncio(30, 180), null);
  assert.equal(erroPrazoDoAnuncio(180, 180), null);
  assert.equal(erroPrazoDoAnuncio(30, 30), null);
  assert.equal(erroPrazoDoAnuncio("60", "90"), null, "o texto do formulário também conta");
  for (const vazia of [null, undefined, 0, ""]) assert.equal(erroPrazoDoAnuncio(90, vazia), null, `máxima ${String(vazia)}`);
});

test("regra: máxima menor que a mínima é recusada", () => {
  assert.equal(erroPrazoDoAnuncio(180, 90), MSG_PRAZO_MAX_MENOR);
  assert.equal(erroPrazoDoAnuncio(91, 90), MSG_PRAZO_MAX_MENOR);
});

test("regra: as mensagens dizem o intervalo da plataforma", () => {
  assert.match(MSG_PRAZO_MINIMO, /entre 30 e 180 dias/);
  assert.match(MSG_PRAZO_MAXIMO, /entre 30 e 180 dias/);
});

test("cartões: só os valores do intervalo, e cada um passa na regra", () => {
  assert.deepEqual([...OPCOES_DURACAO_MINIMA], ["30", "60", "90", "180"]);
  assert.deepEqual([...OPCOES_DURACAO_MAXIMA], ["90", "180"]);
  for (const min of OPCOES_DURACAO_MINIMA) assert.equal(erroPrazoDoAnuncio(min, null), null);
  for (const max of OPCOES_DURACAO_MAXIMA) assert.equal(erroPrazoDoAnuncio(30, max), null);
});

/** O corpo da função exportada `nome` em actions.ts, até à próxima função exportada. */
function corpo(nome: string): string {
  const src = ler("src/lib/data/actions.ts");
  const i = src.indexOf(`export async function ${nome}(`);
  assert.ok(i >= 0, `${nome} existe`);
  const j = src.indexOf("\nexport ", i + 10);
  return src.slice(i, j < 0 ? undefined : j);
}

for (const nome of ["createProperty", "updateProperty"]) {
  test(`servidor: ${nome} recusa o prazo fora de 30 a 180 ANTES de gravar`, () => {
    const c = corpo(nome);
    const m = c.match(/const (\w+) = erroPrazoDoAnuncio\(input\.minPeriodDays, input\.maxPeriodDays\);\s*if \(\1\) return \{ ok: false, error: \1 \};/);
    assert.ok(m, `${nome} chama erroPrazoDoAnuncio e devolve o erro`);
    const chamada = c.indexOf(m[0]);
    for (const escrita of ["min_period_days:", "max_period_days:", ".insert(", ".update("]) {
      const k = c.indexOf(escrita);
      if (k >= 0) assert.ok(chamada < k, `${nome}: a recusa vem antes de ${escrita}`);
    }
    assert.ok(c.includes("min_period_days:"), `${nome} grava a mínima (a escrita que a trava guarda)`);
  });
}

test("servidor: a regra vem do módulo puro (uma fonte só para o servidor e os cartões)", () => {
  assert.match(ler("src/lib/data/actions.ts"), /import \{ erroPrazoDoAnuncio \} from "@\/lib\/anuncio\/prazo-anuncio";/);
});

test("editor: sem campos numéricos livres da estadia; usa os mesmos cartões do assistente", () => {
  const ed = ler("src/app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx");
  assert.doesNotMatch(ed, /Estadia mínima \(dias\)|Estadia máxima \(dias\)/);
  assert.doesNotMatch(ed, /type="number"[^>]*value=\{(minPeriod|maxPeriod)\}/);
  assert.doesNotMatch(ed, /onChange=\{\(e\) => set(Min|Max)Period\(e\.target\.value\)\}/, "nada escreve a estadia à mão");
  assert.match(ed, /<CamposPrazo minPeriod=\{minPeriod\} setMinPeriod=\{setMinPeriod\} maxPeriod=\{maxPeriod\} setMaxPeriod=\{setMaxPeriod\} \/>/);
  const assistente = ler("src/app/(dashboard)/dashboard/imoveis/novo/etapa-preco.tsx");
  assert.match(assistente, /<CamposPrazo minPeriod=\{p\.minPeriod\} setMinPeriod=\{p\.setMinPeriod\} maxPeriod=\{p\.maxPeriod\} setMaxPeriod=\{p\.setMaxPeriod\} \/>/);
});
