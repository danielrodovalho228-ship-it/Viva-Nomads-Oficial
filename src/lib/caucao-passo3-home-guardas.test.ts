/*
  Trava da frase da caução no passo 3 da home ("Assine com segurança"). Gerente, 14/12/2026, ronda de prova das 09h: a
  frase oscilou entre as rondas das 03h (com a cláusula de devolução) e das 09h (só «paga direto ao proprietário»).
  Pede para a fixar na redação aprovada e para registar a fonte única dela.
  A cláusula de devolução segue a regra do Gerente de 12/12/2026 (#4594: a caução é paga direto ao proprietário, fica
  com ele e é ele que a devolve no fim da estadia, depois da vistoria de saída). «Vistoria» segue a regra do Daniel de 13/12.
  FONTE ÚNICA: PASSO_ASSINATURA_HOME, em src/lib/faixas.ts (ao lado de CAUCAO_FRASE e CAUCAO_REGRA_PUBLICA). A home não
  escreve a frase: importa a constante. A redação aprovada está escrita aqui à mão, letra a letra, para que nenhuma
  mudança passe sem mudar esta trava.
  A frase mostrada, também em produção, tem a e2e t9464 (prova ao vivo do E962).
  Roda: node --test src/lib/caucao-passo3-home-guardas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import * as faixas from "./faixas.ts";

const APROVADA =
  "Caução de 50% do aluguel da estadia, no máximo 3 vezes o valor mensal, paga direto ao proprietário, que a devolve no fim da estadia, depois da vistoria de saída. Contrato assinado digitalmente, com validade jurídica.";
const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("passo 3 da home: a fonte única (PASSO_ASSINATURA_HOME) tem a redação aprovada, com a cláusula de devolução", () => {
  const frase = (faixas as Record<string, unknown>).PASSO_ASSINATURA_HOME;
  assert.equal(frase, APROVADA);
});

test("passo 3 da home: a página importa a fonte única e não escreve a frase da caução", () => {
  const home = fonteSemComentarios(ler("src/app/(public)/page.tsx"));
  assert.match(home, /import \{[^}]*\bPASSO_ASSINATURA_HOME\b[^}]*\} from "@\/lib\/faixas";/);
  assert.match(home, /<Step n="3" [^>]*title="Assine com segurança" text=\{PASSO_ASSINATURA_HOME\} \/>/);
  // Nenhuma outra cópia da frase do passo na página: nem "paga direto ao proprietário", nem a cláusula de devolução.
  assert.doesNotMatch(home, /paga direto ao proprietário/);
  assert.doesNotMatch(home, /a devolve no fim/);
});

test("passo 3 da home: a frase não perde a cláusula de devolução nem volta a «conferência»", () => {
  const frase = String((faixas as Record<string, unknown>).PASSO_ASSINATURA_HOME ?? "");
  assert.match(frase, /paga direto ao proprietário, que a devolve no fim da estadia, depois da vistoria de saída\./);
  assert.doesNotMatch(frase, /confer[êe]ncia/i);
  assert.doesNotMatch(frase, /dentro da Viva|a Viva (?:guarda|segura|devolve)/);
});
