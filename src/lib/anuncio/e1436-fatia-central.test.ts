/*
  E1436 — fatia central (passos 3 a 5, mockups e1436-cadastro-completo, aprovados pelo Daniel em 11/12).
  A. A qualificação separada morre: o quadro "Qualificação, 1 de 5" deixa de existir no fluxo. O anúncio novo começa no
     Passo 1; a avaliação do nível vive dentro do Passo 4 (Detalhes e comodidades). Os links antigos (?qualificacao=1,
     o botão "Qualificação" de Meus imóveis) levam ao nível no Passo 4 — nada se perde: as respostas da qualificação já
     tinham casa no Passo 4 (padrão mínimo, internet, comodidades e o nível).
  Roda: node --test src/lib/anuncio/e1436-fatia-central.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { etapaPedida } from "./cadastro-e1436.ts";
import { ETAPA } from "./etapas-ids.ts";

const ler = (p: string) => readFileSync(join(process.cwd(), "src", p), "utf8");
const pagina = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
const meus = ler("app/(dashboard)/dashboard/imoveis/imoveis-client.tsx");

test("A1. o assistente não tem mais a tela da Qualificação", () => {
  assert.doesNotMatch(pagina, /<Qualificacao\b/);
  assert.doesNotMatch(pagina, /from "\.\/qualificacao"/);
  assert.doesNotMatch(pagina, /mostrarQualificacao/);
  assert.doesNotMatch(pagina, /começa pela qualificação/);
});

test("A2. ?qualificacao=1 (link antigo) abre o Passo 4, onde o nível vive; ?etapa= continua a mandar", () => {
  assert.equal(etapaPedida(null, "1"), ETAPA.detalhes);
  assert.equal(etapaPedida(null, null), null);
  assert.equal(etapaPedida(null, "0"), null);
  assert.equal(etapaPedida("regras", "1"), ETAPA.regras);
  assert.equal(etapaPedida("fotos", null), ETAPA.fotos);
  assert.match(pagina, /etapaPedida\(searchParams\.get\("etapa"\), searchParams\.get\("qualificacao"\)\)/);
  // E o primeiro desenho já nasce no passo pedido (sem saltar do Passo 1).
  assert.match(pagina, /etapaPedida\(paramsIniciais\.get\("etapa"\), paramsIniciais\.get\("qualificacao"\)\)/);
});

test("A3. ?qualificacao=1 abre o bloco do nível (como o link do nível, #nivel-cadastro)", () => {
  assert.match(pagina, /paramsIniciais\.get\("qualificacao"\) === "1"\s*\|\|\s*window\.location\.hash === `#\$\{ANCORA_NIVEL_CADASTRO\}`/);
});

test("A4. Meus imóveis: o rascunho leva ao nível no Passo 4, não às 5 telas", () => {
  assert.doesNotMatch(meus, /qualificacao=1/);
  assert.match(meus, /href=\{destinoNivel\(p\.id, "draft"\)\}[^>]*data-testid="rascunho-nivel"/);
  assert.match(meus, />\s*Nível do anúncio\s*</);
});
