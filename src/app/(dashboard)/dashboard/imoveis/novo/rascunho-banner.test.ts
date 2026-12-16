/*
  Lab 0ede9c2 (t115): com rascunho no servidor a tela mostra o aviso "anúncio em andamento" em vez de aplicar o
  rascunho local, e a etapa "Tipo" (onde fica "Importar meu anúncio") nunca abria. O spec precisa achar o aviso
  pelo data-testid e abrir o rascunho já na etapa 0 (?etapa=0).
  Roda: node --test "src/app/(dashboard)/dashboard/imoveis/novo/rascunho-banner.test.ts"
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pagina = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const spec = readFileSync(new URL("../../../../../../tests/e2e/specs/t115-importar-anuncio.spec.ts", import.meta.url), "utf8");

test("aviso de rascunho em andamento e seu botão Continuar têm data-testid", () => {
  assert.match(pagina, /data-testid="rascunho-aviso"/);
  assert.match(pagina, /data-testid="rascunho-continuar"/);
});

test("t115 não depende de a tela já ter carregado o aviso: espera o aviso OU o botão e abre o Passo 1 (E104: o importar mora lá)", () => {
  assert.match(spec, /rascunho-continuar/);
  assert.match(spec, /etapa=tipo/);
  assert.doesNotMatch(spec, /isVisible\(\)\.catch/);
});

test("E50 + mockups cadastro-imovel-01..10: um H1 só (o título do passo); o cartão de retomar o rascunho e o 'Passo X de 10' ficam", () => {
  const src = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
  // Asserção alterada (E1436 fatia 1, 11/12): o título de todas as etapas vem do cabeçalho do mockup e1436 (CabecalhoPasso desenha o h1).
  // O H1 único é o do CabecalhoPasso (o título do mockup e1436), um só na página; a página não desenha outro h1.
  assert.equal(src.match(/<h1\b/g)?.length ?? 0, 0);
  assert.equal(src.match(/<CabecalhoPasso\b/g)?.length, 1);
  assert.match(src, /<CabecalhoPasso[^>]*pergunta=\{ETAPAS_E1436\[pos\]\.titulo\}[^>]*testidPergunta="passo-titulo"/);
  assert.doesNotMatch(src, /data-testid="cadastro-apresentacao"/, "o banner com foto saiu: o desenho abre direto na pergunta do passo");
  assert.match(src, /data-testid="rascunho-aviso"/);
  // E1328 (etapa C), mudança declarada: o "N de 10 · Nome" mora na barra do topo da moldura nova; o rodapé é o dela.
  assert.match(src, /<TopoPassos\s+n=\{pos \+ 1\}/);
  assert.match(src, /<RodapeCadastro\s+n=\{pos \+ 1\}\s+total=\{ORDEM_ETAPAS\.length\}/);
});
