/*
  E1328 (Cadastro v2, etapa C) — a conta da trava de fidelidade: a fração de pixels diferentes entre a tela real e a
  captura aprovada, fora das zonas tapadas ("Guardado há…", o mapa). Tolerância da casa: 0,5%.
  Roda: node --test src/lib/cadastro-v2/e1328-fidelidade.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { TOLERANCIA_FIDELIDADE, diferencaDePixels } from "./fidelidade.ts";

/** Imagem RGBA w×h de uma cor só. */
const lisa = (w: number, h: number, rgb: [number, number, number]) => {
  const a = new Uint8Array(w * h * 4);
  for (let i = 0; i < a.length; i += 4) a.set([...rgb, 255], i);
  return a;
};

test("iguais: 0 pixels diferentes", () => {
  const r = diferencaDePixels(lisa(10, 10, [255, 255, 255]), lisa(10, 10, [255, 255, 255]), 10, 10);
  assert.deepEqual(r, { diferentes: 0, comparados: 100, fracao: 0 });
});

test("um pixel diferente em 100 = 1%; o antisserrilhado leve (soma ≤ 30) não conta", () => {
  const a = lisa(10, 10, [255, 255, 255]);
  const b = lisa(10, 10, [255, 255, 255]);
  b.set([0, 0, 0, 255], 4 * 7);
  b.set([245, 245, 245, 255], 4 * 8); // 30 de diferença somada: não conta
  const r = diferencaDePixels(a, b, 10, 10);
  assert.equal(r.diferentes, 1);
  assert.equal(r.fracao, 0.01);
});

test("a zona tapada não entra na conta (nem no total)", () => {
  const a = lisa(10, 10, [255, 255, 255]);
  const b = lisa(10, 10, [255, 255, 255]);
  for (let y = 0; y < 2; y++) for (let x = 0; x < 5; x++) b.set([0, 0, 0, 255], 4 * (y * 10 + x));
  const r = diferencaDePixels(a, b, 10, 10, [{ x: 0, y: 0, largura: 5, altura: 2 }]);
  assert.deepEqual(r, { diferentes: 0, comparados: 90, fracao: 0 });
});

test("a zona tapada que sai da imagem é cortada nas bordas", () => {
  const r = diferencaDePixels(lisa(4, 4, [0, 0, 0]), lisa(4, 4, [0, 0, 0]), 4, 4, [{ x: -2, y: 2, largura: 10, altura: 10 }]);
  assert.equal(r.comparados, 8);
});

test("a mesma letra deslocada 1 px (subpixel da captura) não conta; um bloco que falta conta", () => {
  const a = lisa(20, 10, [255, 255, 255]);
  const b = lisa(20, 10, [255, 255, 255]);
  for (let y = 3; y < 7; y++) a.set([0, 0, 0, 255], 4 * (y * 20 + 5));
  for (let y = 4; y < 8; y++) b.set([0, 0, 0, 255], 4 * (y * 20 + 6));
  assert.equal(diferencaDePixels(a, b, 20, 10).diferentes, 0, "deslocada 1 px na diagonal");
  const c = lisa(20, 10, [255, 255, 255]);
  for (let y = 2; y < 8; y++) for (let x = 12; x < 16; x++) c.set([0, 0, 0, 255], 4 * (y * 20 + x));
  assert.equal(diferencaDePixels(a, c, 20, 10).diferentes, 4 + 24, "a letra que sumiu e o bloco que apareceu");
  assert.equal(diferencaDePixels(a, b, 20, 10, [], 30, 0).diferentes, 8, "sem vizinhança, o deslocamento conta");
});

test("tamanhos diferentes não se comparam: erro com as medidas", () => {
  assert.throws(() => diferencaDePixels(lisa(4, 4, [0, 0, 0]), lisa(4, 5, [0, 0, 0]), 4, 4), /tamanho/);
});

test("a tolerância da casa é 0,5%", () => {
  assert.equal(TOLERANCIA_FIDELIDADE, 0.005);
});

// Mordida da Pista 3 (05/12), fugitivos da conta pura (K3c, K3d e os irmãos que a varredura de mutação achou): as bordas
// fracionárias das zonas tapadas, os canais G e B, os valores padrão da vizinhança e do limiar, a borda direita.
test("zona tapada fracionária: do floor do início ao ceil do fim, nos dois eixos; y negativo é cortado em 0", () => {
  const branca = lisa(6, 3, [255, 255, 255]);
  assert.equal(diferencaDePixels(branca, branca, 6, 3, [{ x: 1.5, y: 0, largura: 2, altura: 1 }]).comparados, 18 - 3, "x 1,5 a 3,5 tapa as colunas 1, 2 e 3");
  assert.equal(diferencaDePixels(branca, branca, 6, 3, [{ x: 0, y: 0.5, largura: 1, altura: 1.2 }]).comparados, 18 - 2, "y 0,5 a 1,7 tapa as linhas 0 e 1");
  assert.equal(diferencaDePixels(branca, branca, 6, 3, [{ x: 0, y: -1, largura: 2, altura: 2 }]).comparados, 18 - 2, "y de -1 a 1 tapa só a linha 0 (e nada do fim)");
});

test("um pixel que muda só no verde, ou só no azul, conta", () => {
  const a = lisa(5, 5, [100, 100, 100]);
  const g = lisa(5, 5, [100, 100, 100]);
  g.set([100, 200, 100, 255], 4 * 12);
  const b = lisa(5, 5, [100, 100, 100]);
  b.set([100, 100, 200, 255], 4 * 12);
  assert.equal(diferencaDePixels(a, g, 5, 5).diferentes, 1, "só o verde");
  assert.equal(diferencaDePixels(a, b, 5, 5).diferentes, 1, "só o azul");
});

test("os padrões: vizinhança de 1 px (deslocado 2 px conta) e limiar 30 (40 de diferença conta)", () => {
  const a = lisa(10, 5, [255, 255, 255]);
  const d = lisa(10, 5, [255, 255, 255]);
  a.set([0, 0, 0, 255], 4 * (2 * 10 + 3));
  d.set([0, 0, 0, 255], 4 * (2 * 10 + 5));
  assert.equal(diferencaDePixels(a, d, 10, 5).diferentes, 2, "a 2 px não é subpixel");
  const c = lisa(10, 5, [255, 255, 255]);
  c.set([235, 235, 255, 255], 4 * (2 * 10 + 5));
  assert.equal(diferencaDePixels(lisa(10, 5, [255, 255, 255]), c, 10, 5).diferentes, 1, "40 de diferença somada conta");
});

test("a vizinhança não salta de linha na borda direita", () => {
  const a = lisa(3, 2, [255, 255, 255]);
  const b = lisa(3, 2, [255, 255, 255]);
  a.set([0, 0, 0, 255], 4 * 2); // (2, 0) preto em a
  b.set([0, 0, 0, 255], 4 * 3); // (0, 1) preto em b: não é vizinho de (2, 0)
  assert.equal(diferencaDePixels(a, b, 3, 2).diferentes, 2);
});

test("tudo tapado: nada comparado, fração 0", () => {
  assert.deepEqual(diferencaDePixels(lisa(2, 2, [0, 0, 0]), lisa(2, 2, [255, 255, 255]), 2, 2, [{ x: 0, y: 0, largura: 2, altura: 2 }]), { diferentes: 0, comparados: 0, fracao: 0 });
});
