/*
  ORDEM-DUET-2039 — os dois defeitos de teste da Pista 3 achados na ORDEM-2035.
  t245 "09 imóveis parecidos": o print é do ELEMENTO (o 1º cartão), e o Playwright recorta a caixa do elemento pelo
  retângulo inteiro que a envolve (piso do topo, teto do fundo). A posição vertical do cartão vem da altura de tudo o
  que está acima dele na página do imóvel; com topo fracionário, o mesmo cartão sai com 372 ou 373 px e o texto é
  rasterizado noutra fase de subpixel (depois do #4422, que mexeu em blocos ACIMA do cartão: 372 × 373 e 0,03 %).
  Cura: antes do print, o cartão é transladado pela parte fracionária da sua posição na página, ficando no pixel
  inteiro; a forma do cartão (o que a tela compara) não muda, e 1 px real a mais ou a menos continua a falhar no
  tamanho. A base nova sai do laboratório.
  t1734 caso 2: o servidor grava em dois tempos (o descarte põe status "pedido"; depois abrirEscolha põe
  aguardando_avaliador). A leitura única logo após a espera do status corria contra a 2ª escrita: espera repetida nela.
  Roda: node --test src/lib/ci/t245-t1734-esperas-deterministicas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const T245 = readFileSync("tests/e2e/specs/t245-visual-regressao.spec.ts", "utf8");
const t09 = T245.slice(T245.indexOf('test("09 imóveis parecidos"'), T245.indexOf("09-imoveis-parecidos-${largura}.png"));
const T1734 = readFileSync("tests/e2e/specs/t1734-e1100-confirmar-troca-de-avaliador.spec.ts", "utf8");

test("t245 09: o cartão vai ao pixel inteiro depois de pronta e logo antes do print", () => {
  const pronta = t09.lastIndexOf("await pronta(page);");
  const alinha = t09.indexOf("el.style.transform = `translate(${-fx}px, ${-fy}px)`;");
  assert.ok(pronta > 0 && alinha > pronta, "o alinhamento vem depois da última pronta (nada mais mexe no layout)");
  assert.match(t09, /const fx = \(r\.left \+ window\.scrollX\) % 1;/);
  assert.match(t09, /const fy = \(r\.top \+ window\.scrollY\) % 1;/);
  assert.doesNotMatch(t09, /scrollIntoViewIfNeeded\(\)[^]*el\.style\.transform[^]*scrollIntoViewIfNeeded\(\)/, "nada rola depois do alinhamento");
});

test("t245 09: a força fica — sem tolerância própria (vale a do config, 1 %) e sem fixar a altura do cartão", () => {
  const linha = T245.slice(T245.indexOf("await expect(cartao).toHaveScreenshot(`09-imoveis-parecidos-${largura}.png`"));
  assert.match(linha, /^await expect\(cartao\)\.toHaveScreenshot\(`09-imoveis-parecidos-\$\{largura\}\.png`, \{ mask: mascaras\(page\) \}\);/);
  assert.doesNotMatch(t09, /style\.(height|minHeight|maxHeight)\s*=/);
});

test("t1734 caso 2: aguardando_avaliador é lido com espera repetida, não numa leitura única", () => {
  assert.match(T1734, /await expect\.poll\(async \(\) => \(await linha\(ids\.pedidoB\)\)\.aguardando_avaliador, \{ timeout: 20_000 \}\)\.toBe\(true\);/);
  assert.doesNotMatch(T1734, /expect\(\(await linha\([^)]*\)\)\.aguardando_avaliador\)/, "nenhuma leitura única dessa coluna");
});
