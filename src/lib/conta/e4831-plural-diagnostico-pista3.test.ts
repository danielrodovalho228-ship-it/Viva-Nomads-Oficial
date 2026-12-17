/*
  Pista 3 (#4831, mordida da junção, 17/12): os diagnósticos [E1349] de removerPendentes usam plural() em vez do "(s)".
  Sem esta trava, trocar os dois lados do plural (singular ↔ plural) sobrevivia à suíte: aqui a contagem 1 e a contagem 2
  têm de dar o substantivo certo. (O verbo do ramo dos arquivos fica fora: ver a nota da Code 4 no PR.)
  Roda: node --test --experimental-strip-types src/lib/conta/e4831-plural-diagnostico-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { removerPendentes, type ArmazenamentoDaConta } from "./apagar-conta.ts";

const falha: ArmazenamentoDaConta = { remover: async () => "erro", removerFotos: async () => "erro" };
const linhas = async (arquivos: number, fotos: number) => {
  const out: string[] = [];
  await removerPendentes(
    falha,
    { arquivos: Array.from({ length: arquivos }, (_, i) => ({ bucket: "b", path: `p${i}` })), fotos: Array.from({ length: fotos }, (_, i) => `f${i}`) },
    (l) => out.push(l),
  );
  return out.join("\n");
};

test("P3-4831-1: um arquivo e uma foto — singular", async () => {
  const t = await linhas(1, 1);
  assert.match(t, /: 1 arquivo do bucket b /);
  assert.match(t, /: 1 foto de anúncio não saiu \(erro\)/);
});

test("P3-4831-2: dois arquivos e duas fotos — plural", async () => {
  const t = await linhas(2, 2);
  assert.match(t, /: 2 arquivos do bucket b /);
  assert.match(t, /: 2 fotos de anúncio não saíram \(erro\)/);
  assert.doesNotMatch(t, /\(s\)/);
});
