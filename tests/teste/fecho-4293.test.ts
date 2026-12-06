/*
  Fecho da Pista 3 (mordida do PR 4293, E1279): a lista dos domínios simulados é ÚNICA — nem a guarda do código nem o
  resolvedor do laboratório guardam uma cópia própria dos domínios (em nenhuma grafia).
  Roda: node --test tests/teste/fecho-4293.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../../src/lib/fonte-sem-comentarios.ts";

const codigo = (f: string) => fonteSemComentarios(readFileSync(f, "utf8")).split("\n");
// Qualquer grafia: literal ("x.vivanomads.test"), escapada numa regex (vivanomads\.test) ou partida numa concatenação.
const DOMINIO = /vivanomads(\\*\.|["'`]\s*\+\s*["'`]\.?)test/i;

test("F-D4: em email-dominio.ts, os domínios simulados só aparecem nas duas constantes (DOMINIO_LAB e DOMINIO_TESTE)", () => {
  const linhas = codigo("src/lib/email-dominio.ts").filter((l) => DOMINIO.test(l)).map((l) => l.trim());
  assert.deepEqual(linhas, ['export const DOMINIO_LAB = "lab.vivanomads.test";', 'export const DOMINIO_TESTE = "teste.vivanomads.test";']);
});

test("F-D4b: o resolvedor do laboratório não escreve os domínios simulados — lê a lista única", () => {
  assert.deepEqual(codigo("src/lib/email-dominio-dns.ts").filter((l) => DOMINIO.test(l)), []);
  assert.match(codigo("src/lib/email-dominio-dns.ts").join("\n"), /\.\.\.DOMINIOS_SIMULADOS\]/);
});
