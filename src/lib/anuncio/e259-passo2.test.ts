/* Roda: node --test src/lib/anuncio/e259-passo2.test.ts — E259 (3)(4) (prova de publicação do QA, 30/10). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { IA_LIMITE_DIA, mensagemLimitePreenchimento } from "../ai/anuncio-prompt.ts";

const ler = (p: string) => readFileSync(p, "utf8");

test("(3) a contagem do Passo 2 soma as fotos já concluídas no envio", () => {
  const passo = ler("src/app/(dashboard)/dashboard/imoveis/novo/etapa-fotos.tsx");
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 2 do protótipo): o contador é o da FotosVista ("N de 8 mínimas"), com as
  // concluídas no envio; o progresso vem do useEnvioFotos (o mesmo enviarFotos).
  assert.match(passo, /aoProgresso: \(x\) => setEnviadas\(x\?\.feitas \?\? 0\)/);
  assert.match(passo, /concluidasNoEnvio=\{enviadas\}/);
  const envio = ler("src/components/cadastro-v2/use-envio-fotos.ts");
  assert.match(envio, /p\.aoProgresso\?\.\(\{ feitas, total \}\);/);
  assert.match(envio, /p\.aoProgresso\?\.\(null\);/);
  assert.match(ler("src/lib/cadastro-v2/fotos.ts"), /return FOTOS\.contador\(fotos \+ concluidasNoEnvio, MINIMO_FOTOS\);/);
});

test("(4) o limite diz o que parou (o preenchimento) e o que continua (as comodidades do Passo 5)", () => {
  const m = mensagemLimitePreenchimento(IA_LIMITE_DIA);
  assert.match(m, /^Limite de 10 preenchimentos automáticos por dia atingido/);
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 2, regra W-1): as sugestões das fotos moram agora no Passo 2.
  // Asserção alterada (E1436 fatia 1, 11/12): nova ordem dos passos.
  assert.match(m, /As comodidades vistas nas fotos continuam aparecendo no Passo 3\./);
  assert.doesNotMatch(m, /análises por dia/);
  // A detecção do Passo 5 tem limite próprio (não usa o do preenchimento).
  const det = ler("src/lib/data/deteccao-actions.ts");
  assert.match(det, /consumirLimite\(`deteccao:anuncio:\$\{propertyId\}`/);
  assert.doesNotMatch(det, /ia:user:/);
  assert.match(ler("src/app/api/ai/fotos/route.ts"), /falha\("limite", 429, mensagemLimitePreenchimento\(IA_LIMITE_DIA\)\)/);
});
