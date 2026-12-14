/*
  Barra a palavra "vistoria" em textos que o público e os painéis leem
  (ordens d04dea00 / f77ebedf). Desde 13/12/2026 (CK-22 do Daniel, estendida pelo Gerente) a vistoria de entrada e
  saída diz-se "vistoria"; só as frases aprovadas em VISTORIA_APROVADA passam.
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

// Asserção alterada (decisão do Gerente de 13/12/2026: a regra do Daniel, "vistoria" nas telas de check-in e check-out
// (CK-22), estende-se a todo o texto que nomeie a vistoria de entrada e de saída): antes nenhum destes arquivos podia
// dizer "vistoria". Agora a resposta "conferir-documento" da FAQ diz "vistoria do imóvel" (um dos documentos da Viva);
// é a única "vistoria" aceite, e qualquer outra continua barrada.
const VISTORIA_APROVADA: Record<string, string[]> = {
  "src/lib/atendimento/faq.ts": ["(recibo, contrato, laudo, vistoria do imóvel)"],
  // Asserção alterada (Gerente, 14/12/2026: "Conferência de entrada" passa a "Vistoria de entrada" no texto público, pela decisão do Daniel, CK-22); "vistoria de entrada" é a única "vistoria" aceite aqui.
  "src/lib/seo/llms.ts": ["Caução, vistoria de entrada, bairro e documentos"],
  // Asserção alterada (decisão do Gerente de 13/12/2026, dúvidas do #4733: a "conferência de saída" do texto da caução cai na regra da vistoria; a frase diz "vistoria de saída").
  "src/lib/faixas.ts": ["A devolução acontece no fim, depois da vistoria de saída."],
};

for (const arq of ARQUIVOS) {
  test(`sem "vistoria" em texto visível: ${arq}`, () => {
    let txt = readFileSync(arq, "utf8");
    for (const frase of VISTORIA_APROVADA[arq] ?? []) {
      assert.equal(txt.split(frase).length - 1, 1, `${arq}: a frase aprovada aparece uma vez`);
      txt = txt.replace(frase, "");
    }
    assert.doesNotMatch(txt, /vistoria/i);
  });
}
