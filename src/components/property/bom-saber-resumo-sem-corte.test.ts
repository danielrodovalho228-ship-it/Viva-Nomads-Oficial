import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const fonte = readFileSync("src/components/property/bom-saber.tsx", "utf8");

// Varredura 08/11 (390 e 1280 px, /imoveis/[id]): a linha-resumo do "Bom saber" era cortada com "…" ("Sem câmeras no
// interior (declarado pelo…", "Urgente com solução provisória em até 24…"). É a frase que diz o que o morador vai
// encontrar; passou a quebrar em até 2 linhas, sem reticências.
// Asserções alteradas (E1351): o "Bom saber" mostra agora todo o detalhe de cada linha, aberto; não há resumo nem corte
// nenhum (nem reticências, nem limite de linhas). A prova de renderização está em e1351-secoes-abertas.render.test.ts.
test("o Bom saber não corta texto nenhum: sem reticências nem limite de linhas", () => {
  assert.doesNotMatch(fonte, /\btruncate\b|line-clamp|text-ellipsis/);
});
