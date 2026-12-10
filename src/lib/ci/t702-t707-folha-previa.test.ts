// ORDEM-DUET-2251, frente 1: a 390 px o "Ver no tamanho real" do Passo 10 mora só dentro da folha do "Ver prévia"
// (ee37763d7, 06/12). A t702 e a t707 abrem a folha antes, como a t474 (ORDEM-2165) — pela fixture abrirTamanhoReal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (f: string) => readFileSync(new URL(`../../../${f}`, import.meta.url), "utf8");
const FIX = ler("tests/e2e/fixtures/ver-tamanho-real.ts");
const SPECS = {
  t702: ler("tests/e2e/specs/t702-e262-galeria-e-destaques.spec.ts"),
  t707: ler("tests/e2e/specs/t707-e262-galeria-destaques-previa.spec.ts"),
};

test("a fixture, a 390, abre a folha do Ver prévia do passo e clica o link DENTRO dela", () => {
  const ramo390 = FIX.match(/if \(largura === 390\) \{([\s\S]*?)\n  \}/)?.[1] ?? "";
  assert.match(ramo390, /getByTestId\("previa-ver-passo"\)\.getByTestId\("v2-ver-previa"\)\.click\(\)/);
  assert.match(ramo390, /getByTestId\("v2-folha-previa"\)\.getByTestId\("previa-tamanho-real-abrir"\)\.click\(\)/);
  assert.ok(ramo390.indexOf("v2-ver-previa") < ramo390.indexOf("v2-folha-previa"), "abre a folha antes de clicar");
  assert.doesNotMatch(ramo390, /:visible/, "a 390 nada de procurar o link fora da folha");
  assert.match(ramo390, /\.click\(\);\n    return;$/, "a 390 sai logo depois do clique na folha (não clica outra vez fora dela)");
});

test("a fixture, fora de 390, mantém o link visível da coluna da prévia (o caminho que já passava a 1280)", () => {
  const resto = FIX.split(/if \(largura === 390\) \{[\s\S]*?\n  \}/)[1] ?? "";
  assert.match(resto, /'\[data-testid="previa-tamanho-real-abrir"\]:visible'\)\.first\(\)\.click\(\)/);
});

for (const [nome, src] of Object.entries(SPECS)) {
  test(`${nome}: todas as aberturas do tamanho real passam pela fixture, com a largura do teste`, () => {
    assert.match(src, /import \{ abrirTamanhoReal \} from "\.\.\/fixtures\/ver-tamanho-real";/);
    assert.doesNotMatch(src, /previa-tamanho-real-abrir/, "nenhum clique direto no link (o que falhava a 390)");
    const usos = src.match(/await abrirTamanhoReal\(p, largura\);/g) ?? [];
    assert.equal(usos.length, nome === "t702" ? 1 : 2);
  });
  test(`${nome}: continua a correr nas duas larguras e cita a ordem`, () => {
    assert.match(src, /const LARGURAS = \[1280, 390\] as const;/);
    assert.match(src, /ORDEM-DUET-2251/);
  });
}
