/*
  Barra o nome antigo da vistoria ("conferência de entrada/saída") em textos que o público e os painéis leem.
  Decisão do Daniel de 13/12/2026: "vistoria em tudo, sem excepções, também nos textos públicos".
  Roda: node --test src/lib/sem-vistoria-texto.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const ARQUIVOS = [
  "src/lib/atendimento/faq.ts",
  "src/lib/atendimento/viva-prompt.ts",
  "src/lib/atendimento/viva-cenarios.ts",
  "src/lib/seo/llms.ts",
  "src/lib/faixas.ts",
  "src/lib/atendimento/resumo.ts",
  "src/components/documentos/documentos-contrato.tsx",
  "src/app/(dashboard)/dashboard/reembolsos/page.tsx",
  "src/app/(dashboard)/dashboard/garantias/garantias-client.tsx",
];

// ASSERÇÃO ALTERADA (vistoria em tudo, decisão do Daniel de 13/12, autorizada pelo Gerente): antes estes arquivos
// não podiam dizer "vistoria" (só a frase aprovada da FAQ passava). Agora a inspecção de entrada e saída do imóvel
// chama-se "vistoria" em todo o lado, e a guarda inverte-se: barra "conferência de/da/do entrada/saída", que era o
// nome antigo desse mesmo sentido. Os outros sentidos de "conferência" (documentos, código de conferência) ficam livres.
const CONFERENCIA_DA_VISTORIA = /\bconfer[êe]ncias?\s+(?:de|da|do)\s+(?:entrada|sa[íi]da)\b/i;

for (const arq of ARQUIVOS) {
  test(`sem "conferência" no sentido da vistoria em texto visível: ${arq}`, () => {
    const txt = readFileSync(arq, "utf8");
    assert.doesNotMatch(txt, CONFERENCIA_DA_VISTORIA);
  });
}

test("a guarda apanha o nome antigo e deixa a vistoria e os outros sentidos", () => {
  assert.match("Conferência de entrada", CONFERENCIA_DA_VISTORIA);
  assert.match("as conferências da saída", CONFERENCIA_DA_VISTORIA);
  assert.doesNotMatch("Vistoria de entrada e saída", CONFERENCIA_DA_VISTORIA);
  assert.doesNotMatch("código de conferência do documento", CONFERENCIA_DA_VISTORIA);
});
