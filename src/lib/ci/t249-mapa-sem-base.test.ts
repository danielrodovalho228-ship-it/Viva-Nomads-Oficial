/*
  ORDEM-DUET-2030 → ORDEM-DUET-2073 — a T249 (b-cobertura, "Anúncio com 17 fotos @1280": "fim: 'Leaflet' coberto por div
  'Não foi possível carregar o mapa agora.'"). Causa: o laboratório é construído SEM a chave da CARTO (de propósito, t258);
  sem mapa-base, o PropertyMap desenhava o Leaflet com o aviso do E419 por cima, e os controles do Leaflet ficavam cobertos.
  A quarentena estreita (os controles dentro do quadro do mapa sem mapa-base não contavam no critério b) tinha prazo:
  "até o produto não desenhar esses controles sem mapa-base". O E1354 (PR #4437, na main desde a0b99d69d) cumpriu-o, e o
  ensaio da Pista 3 provou: a cabeça do 4437 passa a T249 sem a quarentena (36 passados, 3 repetições); a main sem o
  E1354 falha 3/3.
  Trava: a quarentena foi LEVANTADA e não volta — nenhum controle dentro do quadro do mapa sai da conta, com chave ou sem.
  Roda: node --test src/lib/ci/t249-mapa-sem-base.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const F = readFileSync("tests/e2e/fixtures/varredura.ts", "utf8");
const corpo = F.slice(F.indexOf("export async function controlesCobertos"));
const laco = corpo.slice(corpo.indexOf("for (const el of Array.from(document.querySelectorAll<HTMLElement>(SEL)))"));

test("a quarentena da T249 foi levantada: nenhum controle do quadro do mapa sai da conta da cobertura", () => {
  assert.ok(F.includes("export async function controlesCobertos"), "a varredura ainda tem a conta dos controles cobertos");
  assert.ok(laco.length > 0 && laco !== corpo, "o laço dos controles existe");
  assert.doesNotMatch(F, /QUARENTENA \(ORDEM-DUET-2030\)/, "a marca da quarentena não volta");
  assert.equal((F.match(/mapa-quadro/g) ?? []).length, 0, "o quadro do mapa não é exceção na varredura");
  assert.equal((F.match(/sem-chave|data-mapa-base/g) ?? []).length, 0, "sem mapa-base, os controles contam como com a chave");
  // Nenhum outro `continue` por elemento do mapa no laço (o Leaflet conta como qualquer controle).
  assert.doesNotMatch(laco.slice(0, laco.indexOf("\n      }")), /leaflet|mapa/i);
});
