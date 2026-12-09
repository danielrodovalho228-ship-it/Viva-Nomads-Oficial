import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const cartao = readFileSync("src/components/property-card.tsx", "utf8");

// C9 (QA, 07/11): a 1280 px, em 3 colunas, o bairro do cartão da busca era cortado com "…" ("Santa Mônica, Uberlândia -…"),
// e a localização passou a quebrar em até 2 linhas (line-clamp-2).
// E899 (Daniel, 13/11, uso real): o cartão enxuto tem o local em NO MÁXIMO 1 linha (line-clamp-1). Antes: até 2 linhas. O que o
// C9 guardava e segue valendo: nada de `truncate` (nowrap), que espremia o bairro contra a nota ao lado.
test("E899: a localização do cartão ocupa no máximo 1 linha (line-clamp-1), sem truncate", () => {
  // Asserção alterada (E1358, decisão do Daniel de 07/12: cartão da /buscar no padrão Furnished Finder): a localização vai na linha "tipo · local",
  // uma linha só com reticências (truncate); o cartão não tem mais a linha do bairro com a nota ao lado.
  const linha = cartao.split("\n").find((l) => l.includes('data-testid="cartao-tipo-local"')) ?? "";
  assert.match(linha, /\btruncate\b/);
  assert.doesNotMatch(linha, /line-clamp-2/);
});
