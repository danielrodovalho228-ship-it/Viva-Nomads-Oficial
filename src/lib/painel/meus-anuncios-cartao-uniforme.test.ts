/* Conformidade (cartões uniformes, 31/10): em Meus anúncios, todo cartão tem a foto 4:3 sem esticar e os botões no
   mesmo lugar, com ou sem a linha da estadia mínima. Roda: node --test src/lib/painel/meus-anuncios-cartao-uniforme.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const c = readFileSync("src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx", "utf8");

test("a foto do cartão não estica com a altura do cartão (sm:self-start); sem foto, nenhuma caixa no lugar dela", () => {
  assert.match(c, /className="aspect-\[4\/3\] w-full shrink-0 sm:w-48 sm:self-start"/);
  // ASSERÇÃO ALTERADA (ORDEM-2038 §2, t622): antes exigia a superfície neutra 4:3 sem foto; agora exige que ela NÃO exista
  // (área de foto vazia é defeito) — a moldura só nasce com foto.
  assert.doesNotMatch(c, /className="flex aspect-\[4\/3\][^"]*bg-surface-2/);
  assert.match(c, /\{temFoto && \(\s*<div className="relative w-full shrink-0 sm:w-48 sm:self-start" data-testid="meu-anuncio-foto">/);
});

test("o preço ocupa o espaço que sobra e quebra a linha; os botões não descem só num cartão", () => {
  assert.match(c, /data-testid="anuncio-rodape">\s*<div className="min-w-0 flex-1 basis-56">/);
});
