/* Roda: node --test src/lib/anuncio/uma-qualificacao.test.ts — E196 (uma "Qualificação" só). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const cartao = readFileSync("src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx", "utf8");
const pagina = readFileSync("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx", "utf8");
const rotaQualificar = readFileSync("src/app/(dashboard)/qualificar/page.tsx", "utf8");

// Asserção alterada (E1436 fatia central, 13/12: a qualificação separada morreu; o nível vive no Passo 4).
test("o botão do rascunho leva ao nível no Passo 4 (já não às 5 telas); o link antigo ?qualificacao=1 também", () => {
  assert.match(cartao, /href=\{destinoNivel\(p\.id, "draft"\)\}[^>]*>\s*Nível do anúncio\s*</);
  assert.match(pagina, /paramsIniciais\.get\("qualificacao"\) === "1"/);
  assert.doesNotMatch(pagina, /qualDoRascunho/);
});

test("E196 (fecho): um caminho só — o cartão não tem outro botão e /qualificar só redireciona ao assistente", () => {
  assert.doesNotMatch(cartao, /\/qualificar\?imovel=/);
  assert.doesNotMatch(cartao, /Requisitos e selo/);
  // Asserção alterada (E1436 fatia central, 13/12: a qualificação separada morreu; o nível vive no Passo 4): nenhum botão "Qualificação" no cartão.
  assert.equal((cartao.match(/>\s*Qualificação\s*</g) ?? []).length, 0);
  // A rota antiga não desenha página nenhuma: sem imóvel, o cadastro novo; com imóvel, a Revisão (ou o editor).
  assert.doesNotMatch(rotaQualificar, /QualificarClient|<[A-Z]/);
  assert.match(rotaQualificar, /if \(!id\) redirect\(destinoQualificarSemImovel\(\)\);/);
  assert.match(rotaQualificar, /redirect\(destinoDaQualificacao\(await resumoImovelDoDono\(id\)\)\);/);
});
