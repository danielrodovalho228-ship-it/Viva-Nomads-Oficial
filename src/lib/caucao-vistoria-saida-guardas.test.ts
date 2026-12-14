/*
  A frase da regra da caução diz "vistoria de saída" (decisão do Gerente de 13/12/2026, nas dúvidas do #4733: a
  "conferência de saída" do texto da caução cai na regra da vistoria já decidida — CK-22 do Daniel, estendida a todo o
  texto que nomeie a vistoria de entrada e de saída). A frase é fonte única em duas constantes gémeas:
   - CAUCAO_REGRA_PUBLICA (faixas.ts): /para-proprietarios, /como-funciona, o guia da Caução e a microcópia do cadastro;
   - LINHA_CAUCAO (reserva-imovel.ts): a linha da caução na caixa de preço do anúncio.
  Roda: node --test src/lib/caucao-vistoria-saida-guardas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CAUCAO_REGRA_PUBLICA } from "./faixas.ts";
import { LINHA_CAUCAO } from "./reserva-imovel.ts";

test("1. as duas frases da regra da caução terminam em 'depois da vistoria de saída.' e não dizem 'conferência'", () => {
  for (const [nome, frase] of [["CAUCAO_REGRA_PUBLICA", CAUCAO_REGRA_PUBLICA], ["LINHA_CAUCAO", LINHA_CAUCAO]] as const) {
    assert.ok(frase.endsWith("A devolução acontece no fim, depois da vistoria de saída."), `${nome}: ${frase}`);
    assert.doesNotMatch(frase, /confer[êe]ncia/i, nome);
  }
});

test("2. /para-proprietarios mostra a regra pela constante (a frase não é reescrita à mão)", () => {
  const pagina = readFileSync(new URL("../app/(public)/para-proprietarios/page.tsx", import.meta.url), "utf8");
  assert.match(pagina, /\{CAUCAO_REGRA_PUBLICA\}/);
  assert.doesNotMatch(pagina, /conferência de saída/);
});
