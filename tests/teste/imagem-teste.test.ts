/*
  A foto das provas da estadia curta (semente e exercício da saída): um PNG verdadeiro, que o servidor do produto abre
  e re-codifica (semMetadados, sharp). O primeiro, de 4×4 em base64, estava corrompido: o site recusou-o na corrida
  50064708658 ("Não foi possível ler a imagem").
  Roda: node --test tests/teste/imagem-teste.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { pngDeTeste } from "../../scripts/teste/imagem-teste.mjs";
import { semMetadados } from "../../src/lib/foto-reconversao.ts";

test("I1 o PNG abre no sharp com o tamanho pedido, e passa pela limpeza de metadados do produto", async () => {
  const png = pngDeTeste(640, 480, 1);
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const m = await sharp(png).metadata();
  assert.equal(m.format, "png");
  assert.equal(m.width, 640);
  assert.equal(m.height, 480);
  assert.ok(await semMetadados(new Uint8Array(png), "image/png"));
  // Tons diferentes: fotos diferentes (o hash perceptual do produto não as dá por iguais).
  assert.notDeepEqual(pngDeTeste(64, 48, 1), pngDeTeste(64, 48, 2));
});
