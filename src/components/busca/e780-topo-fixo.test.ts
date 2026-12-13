/* E780 — o topo da busca no celular fica preso e inteiro: faixa de filtros sticky abaixo do cabeçalho, contagem rola por baixo. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const busca = readFileSync("src/app/(public)/buscar/search-client.tsx", "utf8");
const barra = readFileSync("src/components/busca/barra-pilulas.tsx", "utf8");

test("a faixa de filtros fica num contêiner sticky abaixo do cabeçalho (top-18), no fluxo a partir de lg", () => {
  const i = busca.indexOf('data-testid="busca-topo-fixo"');
  assert.ok(i > 0);
  const tag = busca.slice(busca.lastIndexOf("<div", i), i);
  // Asserção alterada (E1461, Daniel 12/12): o topo público voltou ao celular — a faixa fica abaixo dele (top-18) em todas as
  // larguras, como antes do E1404 (que tinha posto /sticky top-0 z-30 bg-white md:top-18 lg:static/).
  assert.match(tag, /sticky top-18 z-30 bg-white lg:static/);
  const dentro = busca.slice(i, busca.indexOf('data-testid="linha-contagem"'));
  assert.match(dentro, /<BarraPilulas/);
});

test("a linha da contagem NÃO está dentro do trecho preso (rola por baixo)", () => {
  const preso = busca.slice(busca.indexOf('data-testid="busca-topo-fixo"'), busca.indexOf("</BarraPilulas>") > 0 ? busca.indexOf("</BarraPilulas>") : busca.indexOf('/>\n      </div>\n      </div>'));
  assert.doesNotMatch(preso, /linha-contagem/);
});

// Asserção alterada (E1397, 11/12): o painel da faixa presa virou a folha "Buscar" (BottomSheet): altura máxima de 88dvh e o
// miolo rola — a mesma regra (não passa da tela), noutro lugar.
test("a folha aberta pela faixa presa não passa da tela: altura máxima com rolagem no celular", () => {
  assert.match(barra, /<FolhaBusca\b/);
  const folha = readFileSync(new URL("../ui/bottom-sheet.tsx", import.meta.url), "utf8");
  assert.match(folha, /max-h-\[88dvh\]/);
  assert.match(folha, /min-h-0 flex-1 overflow-y-auto/);
});
