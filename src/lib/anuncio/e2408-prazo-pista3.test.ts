import { test } from "node:test";
import assert from "node:assert/strict";
import { MSG_PRAZO_MAXIMO, MSG_PRAZO_MAX_MENOR, MSG_PRAZO_MINIMO, erroPrazoDoAnuncio } from "./prazo-anuncio.ts";

/* E2408 — mordida da Pista 3: o texto que o dono lê fica fixo (sobrevivente Z14), e a máxima vazia em texto passa. */
test("P3-1 — as três recusas dizem ao dono, por extenso, o que ajustar", () => {
  assert.equal(MSG_PRAZO_MINIMO, "A estadia mínima tem de ficar entre 30 e 180 dias.");
  assert.equal(MSG_PRAZO_MAXIMO, "A estadia máxima tem de ficar entre 30 e 180 dias.");
  assert.equal(MSG_PRAZO_MAX_MENOR, "A duração máxima não pode ser menor que a mínima. Ajuste os prazos.");
  assert.equal(erroPrazoDoAnuncio("7", null), "A estadia mínima tem de ficar entre 30 e 180 dias.");
  assert.equal(erroPrazoDoAnuncio(30, "365"), "A estadia máxima tem de ficar entre 30 e 180 dias.");
  assert.equal(erroPrazoDoAnuncio(30, ""), null);
});
