/*
  E1494 (14/12) — Conta › Avaliações: a estrutura de três abas (Para avaliar, Recebidas, Feitas) fica.
  (a) A aba "Para avaliar" não tem a região "Recebidas recentes" (título errado na aba errada): as recebidas moram na
      aba Recebidas.
  (b) Um texto de vazio por aba, cada um o seu — nunca o mesmo nos três, nem dois na mesma aba.
  Roda: node --test --experimental-strip-types src/components/avaliacoes/e1494-avaliacoes.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));
const painel = ler("components/avaliacoes/painel.tsx");
const lista = ler("components/avaliacoes/recebidas-lista.tsx");
const aba = (inicio: string) => {
  const i = painel.indexOf(inicio);
  assert.ok(i >= 0, inicio);
  const fim = painel.indexOf("{aba === ", i + inicio.length);
  return painel.slice(i, fim < 0 ? undefined : fim);
};

test("AV-1 (a): 'Para avaliar' sem a região 'Recebidas recentes'", () => {
  const para = aba('{aba === "para-avaliar"');
  assert.doesNotMatch(para, /Recebidas recentes|painel-sem-recebidas|painel-recebida-recente|recentes/);
  assert.doesNotMatch(painel, /Recebidas recentes/);
});

test("AV-2 (b): um vazio por aba, três textos diferentes", () => {
  const titulo = (s: string) => [...s.matchAll(/<EmptyState[\s\S]*?title="([^"]+)"/g)].map((m) => m[1]);
  const para = titulo(aba('{aba === "para-avaliar"'));
  const feitas = titulo(aba('{aba === "feitas"'));
  const recebidas = titulo(lista);
  assert.deepEqual(para, ["Nada para avaliar agora"]);
  assert.deepEqual(feitas, ["Você ainda não avaliou ninguém"]);
  assert.deepEqual(recebidas, ["Nenhuma avaliação publicada ainda"]);
  assert.equal(new Set([...para, ...feitas, ...recebidas]).size, 3);
  // Nenhum segundo texto de vazio solto na aba Para avaliar.
  assert.doesNotMatch(aba('{aba === "para-avaliar"'), /Ainda não há avaliações/);
});
