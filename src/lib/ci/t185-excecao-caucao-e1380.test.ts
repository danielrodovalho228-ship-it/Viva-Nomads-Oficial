// ORDEM-DUET-2253, item 1 (E1380, saída A do coordenador, 10/12): exceção estreita na t185 para a frase da caução.
// Corre a rotina real da spec (problemasDeVocabularioPrecos) sobre os textos reais de /precos (src/lib/precos-pagina.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as PAGINA from "../precos-pagina.ts";
import { REGRA_CAUCAO } from "../caucao-regra.ts";
import { problemasDeVocabularioPrecos, TERMOS_PROIBIDOS_PRECOS } from "../../../tests/e2e/fixtures/vocabulario-precos.ts";

const ler = (f: string) => readFileSync(new URL(`../../../${f}`, import.meta.url), "utf8");
const SPEC = ler("tests/e2e/specs/t185-precos-3s.spec.ts");
const FIX = ler("tests/e2e/fixtures/vocabulario-precos.ts");

/** Todas as cadeias de texto dos exports de precos-pagina.ts (o que a página mostra), uma por linha. */
function textosDaPagina(): string {
  const out: string[] = [];
  const andar = (v: unknown) => {
    if (typeof v === "string") out.push(v);
    else if (Array.isArray(v)) v.forEach(andar);
    else if (v && typeof v === "object") Object.values(v).forEach(andar);
  };
  Object.values(PAGINA).forEach(andar);
  return out.join("\n");
}

test("os textos reais de /precos: a frase da caução aparece uma vez e passa", () => {
  const t = textosDaPagina();
  assert.equal(t.split(REGRA_CAUCAO).length - 1, 1, "a frase da caução está na página (SUBTITULO_OPCIONAIS), uma vez");
  assert.match(t, /aluguel/, "sem a exceção a página reprovaria (o caso do E1380)");
  assert.deepEqual(problemasDeVocabularioPrecos(t), []);
});

test("mutante do coordenador: 'aluguel' noutro texto da página é apanhado", () => {
  const t = textosDaPagina().replace("Opcionais, contratados no momento certo do fluxo.", "Opcionais do aluguel, contratados no momento certo do fluxo.");
  const p = problemasDeVocabularioPrecos(t);
  assert.equal(p.length, 1);
  assert.match(p[0], /termo proibido "aluguel": …[\s\S]*Opcionais do aluguel/);
});

test("uma segunda ocorrência da MESMA frase da caução reprova", () => {
  const t = `${textosDaPagina()}\nCaução: ${REGRA_CAUCAO}.`;
  const p = problemasDeVocabularioPrecos(t);
  assert.ok(p.some((x) => /a frase da caução aparece 2 vezes/.test(x)), p.join(" | "));
  assert.ok(p.some((x) => /termo proibido "aluguel"/.test(x)), "e a 2.ª conta como termo proibido");
});

test("os outros termos continuam proibidos, também ao lado da frase da caução", () => {
  for (const termo of ["inquilino", "locação", "comissão", "Aluguel"]) {
    const p = problemasDeVocabularioPrecos(`Caução: ${REGRA_CAUCAO}. Fale com o ${termo}.`);
    assert.equal(p.length, 1, termo);
  }
  assert.deepEqual(problemasDeVocabularioPrecos("sem nada"), []);
  assert.equal(String(TERMOS_PROIBIDOS_PRECOS), String(/inquilin|loca[çc][ãa]o|aluguel|comiss[ãa]o/i), "a lista de termos é a de antes");
});

test("a exceção lê REGRA_CAUCAO importada; nenhuma cópia da frase no teste", () => {
  assert.match(FIX, /import \{ REGRA_CAUCAO \} from "\.\.\/\.\.\/\.\.\/src\/lib\/caucao-regra\.ts";/);
  for (const [nome, src] of [["fixture", FIX], ["spec", SPEC]] as const) {
    assert.doesNotMatch(src, /\d+% do aluguel|no máximo \d+ vezes/, `${nome}: sem cópia do texto da regra`);
  }
});

test("a t185 usa a rotina, cita a decisão e já não tem o regex solto", () => {
  assert.match(SPEC, /import \{ problemasDeVocabularioPrecos \} from "\.\.\/fixtures\/vocabulario-precos";/);
  assert.match(SPEC, /expect\(problemasDeVocabularioPrecos\(texto\), "vocabulário de \/precos"\)\.toEqual\(\[\]\);/);
  assert.doesNotMatch(SPEC, /not\.toMatch\(\/inquilin/);
  assert.match(SPEC, /E1380, decisão do coordenador de 10\/12, saída A/);
});

test("só a frase EXATA de REGRA_CAUCAO é isenta: outra redação da caução com 'aluguel' reprova", () => {
  for (const t of ["Caução: 60% do aluguel da estadia.", `Caução: ${REGRA_CAUCAO.replace("estadia", "temporada")}.`, `Caução do aluguel: ${REGRA_CAUCAO}.`]) {
    assert.ok(problemasDeVocabularioPrecos(t).some((x) => /termo proibido "aluguel"/.test(x)), t);
  }
});
