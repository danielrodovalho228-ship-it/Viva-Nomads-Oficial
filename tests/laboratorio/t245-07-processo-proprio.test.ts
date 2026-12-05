/*
  Roda: node --test tests/laboratorio/t245-07-processo-proprio.test.ts
  ORDEM-DUET-1949 (decisão do Gerente): a 07 da t245 (/cidades/uberlandia) corre num processo próprio no lab-crítico.
  Prova da Pista 3 (ORDEM-1939, ensaios x0/x1/x2): a t245 sozinha passa a 07; com a t126 e a t190 antes, falha — a t190
  muda dados e espera a página da cidade refazer-se (ISR de 60 s), e a lista passa de 23 para 26 imóveis. O estado
  estragado é do SERVIDOR, não do processo do Playwright: por isso o processo próprio corre ANTES do resto, com 1 worker,
  e com a mesma exigência (1 nova tentativa, instável reprova). Mascarar o título e os cartões enfraquecia a trava: as
  asserções da 07 ficam todas.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const ETIQUETA = "@processo-proprio";
const SPECS = "tests/e2e/specs";
const yml = readFileSync(".github/workflows/lab-critico.yml", "utf8");
const passo = yml.slice(yml.indexOf("- name: Rodar os fluxos críticos"), yml.indexOf("- name: Resultado (cole no corpo do PR)"));
const resumo = yml.slice(yml.indexOf("- name: Resultado (cole no corpo do PR)"), yml.indexOf("- name: Guardar relatório"));
const linhas = passo.split("\n").filter((l) => /npx playwright test /.test(l));

test("a etiqueta está só na 07 da t245, uma vez, e em nenhum outro spec", () => {
  const com = readdirSync(SPECS).filter((f) => f.endsWith(".spec.ts") && readFileSync(`${SPECS}/${f}`, "utf8").includes(ETIQUETA));
  assert.deepEqual(com, ["t245-visual-regressao.spec.ts"]);
  const fonte = readFileSync(`${SPECS}/t245-visual-regressao.spec.ts`, "utf8");
  assert.equal(fonte.split(ETIQUETA).length - 1, 1);
  assert.match(fonte, /^\s+test\("07 \/cidades\/uberlandia", \{ tag: \["@processo-proprio"\] \}, async \(\{ page \}\) => \{$/m);
});

test("a 07 não perdeu asserções: continua a ir à página e a comparar a imagem da base", () => {
  const fonte = readFileSync(`${SPECS}/t245-visual-regressao.spec.ts`, "utf8");
  const corpo = fonte.slice(fonte.indexOf('test("07 /cidades/uberlandia"'), fonte.indexOf('test("08 '));
  assert.match(corpo, /await page\.goto\("\/cidades\/uberlandia", \{ waitUntil: "networkidle" \}\);/);
  assert.match(corpo, /await print\(page, `07-cidade-uberlandia-\$\{largura\}`\);/);
  assert.doesNotMatch(corpo, /skip|fixme|mask/);
});

test("o processo próprio corre PRIMEIRO, só com os etiquetados, 1 worker e a mesma exigência", () => {
  assert.equal(linhas.length, 3, "três corridas: processo próprio, resto, sensíveis à carga");
  const [proprio, resto, carga] = linhas;
  assert.match(proprio, /npx playwright test "\$\{SPECS\[@\]\}" --grep "@processo-proprio" /);
  assert.match(proprio, / --workers=1 /);
  assert.match(proprio, / --retries=1 --fail-on-flaky-tests --pass-with-no-tests /);
  assert.match(proprio, /PLAYWRIGHT_JSON_OUTPUT_NAME=tests\/laboratorio\/saida\/resultado-proprio\.json /);
  assert.match(proprio, /tee tests\/laboratorio\/saida\/e2e-proprio\.txt/);
  assert.match(resto, /--grep-invert "@sensivel-carga\|@processo-proprio" /);
  assert.match(carga, /--grep "@sensivel-carga" --grep-invert "@processo-proprio" /);
});

test("a corrida própria reprova o portão como as outras e aparece no resumo", () => {
  assert.match(passo, /PROPRIO="\$\{PIPESTATUS\[0\]\}"/);
  assert.match(passo, /\[ "\$PROPRIO" -eq 0 \] && \[ "\$RESTO" -eq 0 \] && \[ "\$CARGA" -eq 0 \] \|\| exit 1/);
  assert.ok(passo.indexOf('PROPRIO="${PIPESTATUS[0]}"') < passo.indexOf('RESTO="${PIPESTATUS[0]}"'), "a própria corre antes do resto");
  assert.match(resumo, /e2e-proprio\.txt/);
  assert.match(resumo, /resultado-proprio\.json/);
});
