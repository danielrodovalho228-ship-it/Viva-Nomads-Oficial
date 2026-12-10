import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/*
  E780 REABERTO (print do Daniel, 14/11 09:48): a 390 px o primeiro chip da barra de filtros da /buscar saía cortado na
  borda esquerda e a barra de rolagem aparecia sob os chips. A fileira rolava de lado e invadia a margem da página
  (-mx-4 px-4). Regra: no celular nada rola de lado, sem barra, sem invadir a margem. Prova de tela:
  tests/e2e/specs/t1627-e780-barra-filtros-integra.spec.ts.
  Asserção alterada (E1390, 10/12): a barra à FF tem o cartão da barra e a linha de controles (de fora a fora); a regra
  vale para os dois.
*/
const fonte = readFileSync("src/components/busca/barra-pilulas.tsx", "utf8");
const classes = (id: string) => {
  const i = fonte.indexOf(`data-testid="${id}"`);
  const tag = fonte.slice(fonte.lastIndexOf("<div", i), i);
  return tag.match(/className="([^"]+)"/)![1].split(/\s+/);
};
const PROIBIDAS = ["overflow-x-auto", "overflow-x-scroll", "overflow-auto"];

test("no celular a barra e a linha de controles não rolam de lado", () => {
  for (const id of ["barra-busca", "linha-controles"]) {
    const c = classes(id);
    for (const proibida of PROIBIDAS) assert.ok(!c.includes(proibida), `${id}: "${proibida}" faz rolar de lado no celular`);
  }
});

test("nem a barra nem a linha de controles invadem a margem da página", () => {
  for (const id of ["barra-busca", "linha-controles"]) assert.ok(!classes(id).some((x) => /^-mx-/.test(x)), id);
});

test("as duas vão de fora a fora no celular (w-full), e só do computador para cima encolhem", () => {
  for (const id of ["barra-busca", "linha-controles"]) {
    const c = classes(id);
    assert.ok(c.includes("w-full"), `${id} sem w-full`);
    assert.ok(!c.some((x) => /^(max-w-|w-\[)/.test(x)), `${id} estreita no celular: ${c.join(" ")}`);
  }
});

test("a linha de controles não quebra em duas: Quartos e banheiros encolhe e trunca", () => {
  const c = classes("linha-controles");
  assert.ok(c.includes("flex") && c.includes("items-center") && !c.includes("flex-wrap"), c.join(" "));
});
