/*
  Roda: node --test tests/laboratorio/t245-07-processo-proprio.test.ts
  ORDEM-DUET-1949 (decisão do Gerente): a 07 da t245 (/cidades/uberlandia) corre num processo próprio no lab-crítico.
  Prova da Pista 3 (ORDEM-1939, ensaios x0/x1/x2): a t245 sozinha passa a 07; com a t126 e a t190 antes, falha — a t190
  muda dados e espera a página da cidade refazer-se (ISR de 60 s), e a lista passa de 23 para 26 imóveis. O estado
  estragado é do SERVIDOR, não do processo do Playwright: por isso o processo próprio corre ANTES do resto, com 1 worker,
  e com a mesma exigência (1 nova tentativa, instável reprova). Mascarar o título e os cartões enfraquecia a trava: as
  asserções da 07 ficam todas.
  ORDEM-DUET-1961: no portão do próprio #4390 a Etapa 2 da t2157 publicou um anúncio pela tela a meio da t245 e caíram a
  1280 a 02, 03 e 04 (run 47526003985), depois a 09 e a 06 (run 47533763307). Mesma classe: a t245 inteira na etiqueta.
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

test("a etiqueta está só na t245 (uma vez, no describe de fora) e na t2399: as duas INTEIRAS correm no processo próprio", () => {
  const com = readdirSync(SPECS).filter((f) => f.endsWith(".spec.ts") && readFileSync(`${SPECS}/${f}`, "utf8").includes(ETIQUETA));
  // ASSERÇÃO ALTERADA (Pista 3, ordem 2391, #4565): a t2399 (varredura visual) é da mesma classe da ORDEM-DUET-1961 — lista
  // anúncios reais e a t2157 publica/regrava um a meio dela (o cartão dele caiu como "cartão sem foto" no lab-critico da
  // 400601616 e da 1bd8b30 e no ensaio 48877472310). Mesmo remédio: a t2399 inteira no processo próprio.
  assert.deepEqual(com, ["t2399-varredura-visual.spec.ts", "t245-visual-regressao.spec.ts"].sort());
  const varredura = readFileSync(`${SPECS}/t2399-varredura-visual.spec.ts`, "utf8");
  const describes = [...varredura.matchAll(/^\s*test\.describe\(/gm)].length;
  assert.ok(describes >= 1);
  assert.equal([...varredura.matchAll(/test\.describe\(`T2399 — [^`]*`, \{ tag: \["@processo-proprio"\] \}, \(\) => \{/g)].length, describes, "todo describe da t2399 com a etiqueta");
  assert.equal([...varredura.matchAll(/^test\(/gm)].length, 0, "nenhum teste da t2399 fora do describe etiquetado");
  const fonte = readFileSync(`${SPECS}/t245-visual-regressao.spec.ts`, "utf8");
  assert.equal(fonte.split(ETIQUETA).length - 1, 1);
  // ORDEM-DUET-1961: no portão do #4390 a Etapa 2 da t2157 publicou um anúncio pela tela a meio da t245. Caíram primeiro
  // a 02, 03 e 04 a 1280 (run 47526003985); com essas na etiqueta, caíram a 09 e a 06 a 1280 (run 47533763307). Toda
  // captura pública que lista anúncios reais muda com outro spec que publique: a t245 inteira corre antes do resto.
  assert.match(fonte, /^test\.describe\("T245 — Regressão visual \(adendo do Prompt 40\)", \{ tag: \["@processo-proprio"\] \}, \(\) => \{$/m);
  assert.equal([...fonte.matchAll(/^test\.describe\(/gm)].length, 1, "um só describe de fora: nenhum teste da t245 fica sem a etiqueta");
  assert.equal([...fonte.matchAll(/^test\(/gm)].length, 0, "nenhum teste solto fora do describe etiquetado");
});

test("a 02, a 03 e a 04 não perderam asserções: continuam a comparar a imagem da base", () => {
  const fonte = readFileSync(`${SPECS}/t245-visual-regressao.spec.ts`, "utf8");
  const corpo = (de: string, ate: string) => fonte.slice(fonte.indexOf(`test("${de}`), fonte.indexOf(`test("${ate}`));
  assert.match(corpo("02 ", "03 "), /await print\(page, `02-home-cartoes-\$\{largura\}`, destaques\);/);
  assert.match(corpo("03 ", "04 "), /await print\(page, `03-buscar-\$\{largura\}`\);/);
  assert.match(corpo("04 ", "05 "), /await expect\(page\)\.toHaveScreenshot\(`04-buscar-folha-\$\{largura\}\.png`/);
  for (const c of [corpo("03 ", "04 "), corpo("04 ", "05 ")]) assert.doesNotMatch(c, /skip|fixme/);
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
