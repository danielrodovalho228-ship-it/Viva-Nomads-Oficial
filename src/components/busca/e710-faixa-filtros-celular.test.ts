import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const fonte = readFileSync("src/components/busca/barra-pilulas.tsx", "utf8");
const abre = (id: string) => fonte.lastIndexOf("<", fonte.indexOf(`data-testid="${id}"`));

// E710: a 390 px "Ordenar" e "Mapa" só apareciam rolando a faixa de filtros para o lado. As ações ficam sempre à vista.
// Asserção alterada (E1390, 10/12): a barra à FF põe o ícone de filtros DENTRO do cartão da barra (sempre à vista) e a
// ordenação mora na folha "Filtros"; a linha de controles (Quartos e banheiros, Pets, busca guardada) não rola de lado.
test("o ícone de filtros fica no cartão da barra, sempre à vista; a ordenação mora na folha", () => {
  const barra = fonte.slice(abre("barra-busca"), abre("linha-controles"));
  assert.ok(barra.includes('data-testid="pilula-mais"'));
  assert.doesNotMatch(fonte, /pilula\("ordenar"\)/);
  const linha = fonte.slice(abre("linha-controles"), fonte.indexOf("{aberto && ("));
  assert.ok(linha.includes('data-testid="pilula-mapa"'));
  assert.doesNotMatch(linha, /overflow-x-auto/);
});

// Asserção alterada (E1390, 10/12): do computador (lg) para cima, a barra e a linha de controles ficam lado a lado.
test("do computador para cima a barra e a linha de controles ficam numa linha (lg:flex-row)", () => {
  // Asserção alterada (E1390, 10/12): a linha ganhou data-testid="linha-pilulas" (as E2E medem-na); as classes são as mesmas.
  assert.match(fonte, /<div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center" data-testid="linha-pilulas">/);
});

// Lab t106 (360 px): as ações não podem estourar a tela. Asserção alterada (E1390, 10/12): a linha de controles estica
// "Quartos e banheiros" (min-w-0 flex-1, o texto trunca) em vez de passar da borda.
test("a linha de controles cabe a 360 px (Quartos e banheiros encolhe, nada passa da borda)", () => {
  const quartos = fonte.slice(abre("pilula-quartos"), fonte.indexOf('data-testid="pilula-quartos"'));
  assert.match(quartos, /min-w-0 flex-1/);
  assert.match(fonte, /<span className="min-w-0 truncate">\{quartos \?\? "Quartos e banheiros"\}<\/span>/);
});
