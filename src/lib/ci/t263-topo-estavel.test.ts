/*
  ORDEM-DUET-2242/2243 — a captura "01 página do imóvel inteira" da t263 saía diferente em cada corrida: o <html> tem
  `scroll-smooth` (src/app/layout.tsx), o scrollTo(0, 0) da `pronta()` era animado e nem sempre assentava antes da captura
  (rolagem residual de 0, 3 ou 8 px), e o elemento fixo — o "Fale com a Viva" — descia esses mesmos pixels na imagem da
  página inteira (provado na 2242: 874 / 877 / 882 px, reproduzido fora do site).
  Cura (decisão do Gerente, 2243): a `pronta()` desliga a rolagem suave ANTES de rolar e confirma o topo (rolagem = 0)
  depois das esperas, antes de devolver; o botão fica na imagem — nenhuma máscara para ele.
  Roda: node --test src/lib/ci/t263-topo-estavel.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const T263 = readFileSync("tests/e2e/specs/t263-visual-41.spec.ts", "utf8");
const inicio = T263.indexOf("async function pronta(page: Page)");
const pronta = T263.slice(inicio, T263.indexOf("\n}\n", inicio));

test("t263 pronta(): a rolagem suave é desligada antes de rolar", () => {
  assert.ok(inicio > 0, "a pronta() existe");
  const desliga = pronta.indexOf('document.documentElement.style.scrollBehavior = "auto";');
  const rola = pronta.indexOf("window.scrollTo(0, y);");
  assert.ok(desliga > 0 && rola > desliga, "desliga antes do primeiro scrollTo");
});

test("t263 pronta(): o topo é confirmado (rolagem = 0) depois das esperas, no fim da pronta()", () => {
  const volta = pronta.indexOf("window.scrollTo(0, 0);");
  const espera = pronta.indexOf("await page.waitForTimeout(800);");
  const confere = pronta.search(/await expect\s*\.poll\(\(\) => page\.evaluate\(\(\) => window\.scrollY\)[^\n]*\n?\s*\.toBe\(0\);/);
  assert.ok(volta > 0 && espera > volta && confere > espera, "volta ao topo → espera → confere");
  assert.equal(pronta.slice(confere).match(/scrollTo|waitForTimeout/g), null, "nada rola nem espera depois da conferência");
});

test("t263 01: o botão fixo não é mascarado e a comparação não afrouxa", () => {
  const mascaras = T263.slice(T263.indexOf("function mascaras("), T263.indexOf("async function pronta("));
  assert.doesNotMatch(mascaras, /vn-viva-flut|Fale com a Viva|position:\s*fixed/, "o botão continua na imagem");
  assert.match(T263, /toHaveScreenshot\(`01-imovel-inteiro-\$\{largura\}\.png`, \{ fullPage: true, mask: mascaras\(page\), maxDiffPixelRatio: 0\.02 \}\);/);
  // A pronta() roda antes da comparação e, enquanto existir a marca E990, antes dela: uma falha da conferência do topo é
  // falha de verdade, nunca "falha esperada". Pista 3: o #4509 (E990 decidido) tira a marca; a trava vale com e sem ela.
  const t01 = T263.slice(T263.indexOf('test("01 página do imóvel inteira'), T263.indexOf("01-imovel-inteiro-${largura}.png"));
  const pronta01 = t01.indexOf("await pronta(page);");
  const marca = t01.indexOf("test.fail(");
  assert.ok(pronta01 > 0 && pronta01 < t01.indexOf("toHaveScreenshot("), "pronta() antes da comparação");
  assert.ok(marca === -1 || pronta01 < marca, "pronta() antes do test.fail");
});
