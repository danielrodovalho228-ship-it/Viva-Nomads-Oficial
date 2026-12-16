/*
  E1395 — os resíduos de conformidade da busca, medidos pelo Gerente na prova ao vivo do E1390 contra o mockup aprovado
  (MOCKUP-E1390-sequencia-aprovada.html, passo 4; MOCKUP-E1390-filtros-aprovado.html):
    1. Preço: a barra segmentada "Até 2.500 | 3.500 | 5.000 | 5.000+" — o "5.000+" é o preço MÍNIMO (5 mil ou mais).
    2. Rodapé da folha Filtros: "Mostrar N imóveis" (cheio) por cima, "Limpar tudo" (contorno) por baixo, os dois a toda
       a largura — empilhados, não lado a lado.
    3. Ordenar: Relevância, Menor preço, Maior preço, Mais recentes (a ordem do mockup).
    4. "Descreva com suas palavras": o mockup não o tem na folha Filtros — fica só sob o título da página.
  Os nomes das listas (Tipo, Comodidades, Acessibilidade) não mudam (regra do Daniel).
  Roda: node --test src/components/busca/e1395-conformidade-busca.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";
import * as painel from "../../lib/busca/painel-filtros.ts";
import { valorDaPilula } from "../../lib/busca/pilulas.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8"));
const FOLHA = ler("src/components/busca/painel-filtros-celular.tsx");
const BUSCA = ler("src/app/(public)/buscar/search-client.tsx");

type Seg = { rotulo: string; max?: number; min?: number };
const SEGMENTOS = (painel as Record<string, unknown>).SEGMENTOS_PRECO as Seg[] | undefined;

test("E1395-1a: os segmentos do preço são os do mockup, e o último é o mínimo de 5 mil", () => {
  assert.ok(SEGMENTOS, "falta SEGMENTOS_PRECO");
  assert.deepEqual(SEGMENTOS.map((s) => s.rotulo), ["Até 2.500", "3.500", "5.000", "5.000+"]);
  assert.deepEqual(SEGMENTOS.map((s) => [s.max ?? 0, s.min ?? 0]), [[2500, 0], [3500, 0], [5000, 0], [0, 5000]]);
});

test("E1395-1b: o mínimo filtra, conta como filtro, aparece na pílula e no resumo", () => {
  const base = { ...painel.FILTROS_PAINEL_VAZIOS, minPrice: 5000 } as painel.FiltrosPainel;
  const imovel = (preco: number) => ({ monthlyPrice: preco, condoFee: 0, utilitiesMode: "incluso", utilitiesEstimate: 0, bedrooms: 1, bathrooms: 1 }) as unknown as Parameters<typeof painel.passaNoPainel>[0];
  assert.equal(painel.passaNoPainel(imovel(4800), base), false);
  assert.equal(painel.passaNoPainel(imovel(5200), base), true);
  assert.equal(painel.contarFiltrosPainel(base), 1);
  assert.equal(valorDaPilula("preco", base, {}), "R$ 5.000+");
  assert.match(painel.resumoFiltros(base), /R\$ 5\.000\+/);
});

test("E1395-1c: a folha desenha o preço na barra segmentada (como Quartos), sem as pílulas de escolha", () => {
  const i = FOLHA.indexOf('titulo="Preço"');
  const secao = FOLHA.slice(i, FOLHA.indexOf("</Secao>", i));
  assert.match(secao, /<BarraSegmentada\b[^>]*nome="preco"/);
  assert.match(secao, /SEGMENTOS_PRECO\.map/);
  assert.doesNotMatch(secao, /<ChipFaceta\b/);
  assert.match(secao, /faceta-preco-min-/);
});

test("E1395-1d: o mínimo vai e volta pela URL (?precomin=) e entra nas buscas salvas", () => {
  assert.match(BUSCA, /put\("precomin", minPrice > 0, String\(minPrice\)\)/);
  // Asserção alterada (E1406, 11/12): a leitura do URL mudou-se para precoDaUrl (mínimo e teto voltam juntos).
  assert.match(BUSCA, /const preco = precoDaUrl\(sp\);/);
  assert.match(ler("src/lib/busca/painel-filtros.ts"), /num\("precomin"\)/);
  assert.match(ler("src/lib/busca/buscas-salvas.ts"), /"precomin"/);
});

test("E1395-2: o rodapé empilha — Mostrar (cheio) por cima, Limpar tudo (contorno) por baixo, a toda a largura", () => {
  const i = FOLHA.indexOf("footer={");
  const rodape = FOLHA.slice(i, FOLHA.indexOf('<div className="space-y-6">', i));
  assert.match(rodape, /<div className="flex flex-col gap-3"/);
  const mostrar = rodape.indexOf('data-testid="aplicar-filtros"');
  const limpar = rodape.indexOf('data-testid="limpar-tudo"');
  assert.ok(mostrar > 0 && limpar > 0 && mostrar < limpar, "Mostrar vem antes de Limpar tudo");
  const cls = (testId: string) => {
    const j = rodape.indexOf(`data-testid="${testId}"`);
    return rodape.slice(j, rodape.indexOf(">", j));
  };
  assert.match(cls("aplicar-filtros"), /buttonClasses\(\{ className: "w-full/);
  assert.match(cls("limpar-tudo"), /variant: "secondary", className: "w-full/);
});

test("E1395-3: Ordenar na ordem do mockup — Relevância, Menor preço, Maior preço, Mais recentes", () => {
  const i = BUSCA.indexOf("const opcoesOrdem =");
  const bloco = BUSCA.slice(i, BUSCA.indexOf("];", i));
  const ordem = [...bloco.matchAll(/\["(relevance|recent|price-asc|price-desc)"/g)].map((m) => m[1]);
  assert.deepEqual(ordem, ["relevance", "price-asc", "price-desc", "recent"]);
});

test("E1395-4: 'Descreva com suas palavras' não se repete no topo da folha Filtros; fica sob o título da página", () => {
  assert.doesNotMatch(BUSCA, /data-testid="folha-descreva"/);
  assert.doesNotMatch(BUSCA, /topo=\{/);
  // Asserção alterada (E1417, 13/12): a Sugestão A do Daniel tirou "Descrever o que procuro" de baixo do título (saiu o
  // bloco inteiro); a folha continua sem se repetir na folha Filtros, e agora nada a abre na tela.
  assert.doesNotMatch(BUSCA, /data-testid="abrir-descrever"/);
});
