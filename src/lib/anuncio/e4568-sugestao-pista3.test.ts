/*
  Pista 3, reconfirmação do #4568 na cabeça 38a9a3976 (merge da main: o setTipoDasFotos saiu do aplicarSugestao para o
  aoSugestao, por causa do E1435). Nenhum teste prendia que o aoSugestao ainda APLICA a sugestão das fotos: sem a
  chamada, os quartos, as camas e o resto deixavam de vir das fotos e a suíte ficava verde (mutante vivo, já na main).
  Prende as três peças: o tipo visto guardado só para o aviso da revisão, a aplicação pela ref, e a ref apontada para a
  função que nunca toca no tipo.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const f = readFileSync("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx", "utf8");

test("P3-S1 o aoSugestao guarda o tipo visto e aplica a sugestão das fotos", () => {
  const i = f.indexOf("aoSugestao: (d, escolhidas) => {");
  assert.ok(i > 0, "o aoSugestao com corpo");
  const corpo = f.slice(i, f.indexOf("},", i) + 2);
  assert.ok(corpo.includes("setTipoDasFotos(d.tipo ?? null);"));
  assert.ok(corpo.includes("aplicarSugestaoRef.current(d, escolhidas);"));
  assert.ok(f.includes("aplicarSugestaoRef.current = aplicarSugestao;"));
});
