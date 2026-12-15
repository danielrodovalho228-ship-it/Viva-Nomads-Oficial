/*
  Pista 3, mordida do #4683 (E1458 · A, o Pix do morador): dois mutantes sobreviviam às travas do PR.
   - brlPix com o limiar de "redondo" largo (0.5 em vez de 0.005): R$ 8.450,25 saía "R$ 8.450" — o morador veria um
     valor diferente do que paga. Só o valor redondo perde os centavos.
   - resumoPixDoMorador com o PRIMEIRO bloco em vez do primeiro bloco aceite: com um bloco recusado à frente, o Pix
     cobraria os meses e a caução do bloco errado. A leitura é do servidor (contexto da estadia), por isso a trava é
     sobre a fonte: o bloco vem de blocosOrdenados(...) filtrado pelo status "nao_aceito".
  Roda: node --test src/lib/pix-morador/e4683-pix-centavos-bloco-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { brlPix } from "./pix.ts";

test("P1 os centavos nunca somem: só o valor redondo sai sem vírgula", () => {
  assert.equal(brlPix(8450), "R$ 8.450");
  assert.equal(brlPix(8450.25), "R$ 8.450,25");
  assert.equal(brlPix(8450.1), "R$ 8.450,10");
  assert.equal(brlPix(100.01), "R$ 100,01");
  assert.equal(brlPix(4099.99), "R$ 4.099,99");
});

test("P2 o Pix paga o primeiro bloco ACEITE do contrato (nunca um bloco recusado)", () => {
  const f = fonteSemComentarios(readFileSync(new URL("./servidor.ts", import.meta.url), "utf8"));
  assert.match(f, /const bloco = blocosOrdenados\(c\)\.find\(\(b\) => b\.status !== "nao_aceito"\);\s*if \(!bloco\) return null;/);
  assert.doesNotMatch(f, /blocosOrdenados\(c\)\[0\]/);
});
