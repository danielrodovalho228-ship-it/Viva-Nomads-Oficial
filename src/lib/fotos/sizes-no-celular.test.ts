/*
  Frente de desempenho, parte 3 (§28 do coordenador, 17/12): fotos com o `sizes` certo por superfície. Prova: no celular,
  o maior pedido de foto a no máximo cerca de 2× a largura mostrada (a régua do limite 4 da t9609, #4854).
  O `sizes` só escolhe o arquivo: aqui fica a cláusula do CELULAR de cada superfície (a última, abaixo do sm), escrita
  como a largura que a foto ocupa de facto (medida a 360, 390 e 414 px no laboratório); as do computador ficam como estão.
*/
import test from "node:test";
import assert from "node:assert/strict";
import { CARTAO_NO_CELULAR, NO_CELULAR, sizesDoMosaico } from "./sizes-no-celular.ts";

/** Avalia um calc(a·vw ± b px) de uma cláusula a uma largura de tela (só o que estes sizes usam). */
function avaliar(expr: string, vw: number): number {
  const corpo = expr.replace(/^calc\(/, "(").replace(/(\d+(?:\.\d+)?)vw/g, (_, n) => String((Number(n) * vw) / 100)).replace(/px/g, "");
  return Function(`"use strict"; return (${corpo});`)() as number;
}
/** A largura da cláusula do celular do mosaico: a de "(max-width: 640px)", a primeira. */
const doCelular = (sizes: string) => /^\(max-width: 640px\) (calc\(.*?\)), \(max-width: 1024px\)/.exec(sizes)![1];

// As larguras medidas no laboratório (17/12, 360/390/414 px).
const MEDIDAS: [string, Record<number, number>][] = [
  [NO_CELULAR.larguraToda40, { 360: 320, 390: 350, 414: 374 }],
  [NO_CELULAR.larguraToda42, { 360: 318, 390: 348, 414: 372 }],
  [NO_CELULAR.carrosselPersonas, { 360: 270, 390: 300, 414: 324 }],
  [NO_CELULAR.portaDoAuth, { 360: 302, 390: 332, 414: 356 }],
  [NO_CELULAR.ferramentas, { 360: 328, 390: 358, 414: 382 }],
  [NO_CELULAR.atalhoDaHome, { 360: 152, 390: 167, 414: 179 }],
  [NO_CELULAR.categoriaDeParceiro, { 360: 125, 390: 140, 414: 152 }],
];

test("parte 3 — cada cláusula do celular é a largura medida da foto (±1 px) a 360, 390 e 414", () => {
  for (const [expr, medidas] of MEDIDAS) {
    for (const [vw, px] of Object.entries(medidas)) assert.ok(Math.abs(avaliar(expr, Number(vw)) - px) <= 1, `${expr} a ${vw}: ${avaliar(expr, Number(vw))} ≠ ${px}`);
  }
});

test("parte 3 — o mosaico do cartão: inteira = C, grande = (C−8)·2/3+4, pequena = (C−8)/3, com C a largura do cartão da superfície", () => {
  // Cartões medidos a 390: a lista da busca 332, uma coluna 324, duas colunas 143.
  assert.equal(Math.round(avaliar(CARTAO_NO_CELULAR.listaDaBusca, 390)), 332);
  assert.equal(Math.round(avaliar(CARTAO_NO_CELULAR.umaColuna, 390)), 324);
  assert.equal(Math.round(avaliar(CARTAO_NO_CELULAR.duasColunas, 390)), 143);
  const m = sizesDoMosaico(CARTAO_NO_CELULAR.duasColunas);
  // Grande medida a 390 na home (duas colunas): 94 px; inteira: o cartão.
  assert.equal(Math.round(avaliar(doCelular(m.grande), 390)), 94);
  assert.equal(Math.round(avaliar(doCelular(m.pequena), 390)), 45);
  assert.equal(Math.round(avaliar(doCelular(m.unica), 390)), 143);
  const b = sizesDoMosaico(CARTAO_NO_CELULAR.listaDaBusca);
  // Pequena medida a 390 na busca: 108 px.
  assert.equal(Math.round(avaliar(doCelular(b.pequena), 390)), 108);
});

test("parte 3 — as cláusulas do computador do mosaico ficam como estavam", () => {
  const m = sizesDoMosaico(CARTAO_NO_CELULAR.umaColuna);
  assert.match(m.unica, /^\(max-width: 640px\) calc\(.+\), \(max-width: 1024px\) 50vw, 30vw$/);
  assert.match(m.grande, /^\(max-width: 640px\) calc\(.+\), \(max-width: 1024px\) 33vw, 20vw$/);
  assert.match(m.pequena, /^\(max-width: 640px\) calc\(.+\), \(max-width: 1024px\) 17vw, 10vw$/);
});
