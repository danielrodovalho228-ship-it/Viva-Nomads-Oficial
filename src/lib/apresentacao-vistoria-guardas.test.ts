/*
  O resto da varredura da "conferência" no texto público (Gerente, ronda de 14/12/2026): depois do #4735 ("vistoria em
  tudo"), a única página pública que ainda dizia "conferência de saída" é a apresentação estática (public/apresentacao.html,
  servida em /apresentacao.html): o passo 5 ("Estadia e reembolso") e a regra de ouro da caução. A palavra muda para
  "vistoria" nesse sentido, pela decisão do Daniel (CK-22).
  Roda: node --test src/lib/apresentacao-vistoria-guardas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync("public/apresentacao.html", "utf8");

test("1. a apresentação não diz 'conferência' de entrada ou de saída", () => {
  assert.doesNotMatch(html, /[Cc]onfer[êe]ncias? (de|da|do|na) (entrada|sa[íi]da)/);
});

test("2. o passo 5 e a regra de ouro dizem 'vistoria de saída'", () => {
  assert.match(html, /Pagamento direto ao proprietário\. Ao fim, vistoria de saída e devolução da Caução documentada\./);
  assert.match(html, /A caução é paga direto ao proprietário, fica com ele e é devolvida por ele no fim da estadia, depois da vistoria de saída\./);
});
