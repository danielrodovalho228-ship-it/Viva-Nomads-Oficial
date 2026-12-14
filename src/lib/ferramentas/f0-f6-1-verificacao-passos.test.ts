/*
  F6-1 na F0 (reverificação da Pista 4, ronda do Gerente de 14/12): a 390 o texto dos passos da verificação (tela 18)
  ficava numa coluna de 31 px, uma palavra por linha. O passo é uma linha flexível que quebra (flex-wrap); o texto tinha
  `flex-1` com base 0, por isso nunca obrigava o selo e a ação a descer e encolhia até caber. Com a base de 12rem
  (basis-48), abaixo dessa largura é o selo que desce para a linha seguinte, e o texto fica com a largura da linha.
  A mesma cura do #4753 (F6), descida para a F0.
  Roda: node --test src/lib/ferramentas/f0-f6-1-verificacao-passos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const TELA = readFileSync(new URL("../../app/(dashboard)/dashboard/verificacao/page.tsx", import.meta.url), "utf8");

test("F6-1 (F0): o texto do passo tem base de 12rem: a 390 o selo desce, o texto não encolhe", () => {
  const passos = TELA.slice(TELA.indexOf("function PassosDaVerificacao"), TELA.indexOf("type StatusCaf"));
  assert.ok(passos.length > 0, "a função dos passos existe");
  assert.match(passos, /<li key=\{p\.id\} className="flex flex-wrap items-center gap-3/);
  assert.match(passos, /<span className="min-w-0 flex-1 basis-48">\s*<span className="block text-sm font-semibold text-ink">\{p\.rotulo\}/);
});
