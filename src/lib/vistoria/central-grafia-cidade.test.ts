/*
  Central → Avaliadores: o nome da cidade sai pela mesma função da página pública (grafiaConhecida, E1291) — "Uberlandia"
  gravado na tabela de preços mostra "Uberlândia". Fora do mapa, a Central mostra o nome como foi gravado (a equipa precisa
  de o ver para o corrigir). Só a EXIBIÇÃO muda: o cálculo continua a receber a lista crua.
  Roda: node --test src/lib/vistoria/central-grafia-cidade.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nomeDaCidadeNaCentral, subtituloDaCentral } from "./central-cartoes.ts";

const pagina = readFileSync(new URL("../../app/(dashboard)/admin/avaliadores/page.tsx", import.meta.url), "utf8");

test("a grafia do mapa: 'Uberlandia' gravado sai 'Uberlândia' (com ou sem espaços)", () => {
  assert.equal(nomeDaCidadeNaCentral("Uberlandia"), "Uberlândia");
  assert.equal(nomeDaCidadeNaCentral("  uberlandia "), "Uberlândia");
  assert.equal(nomeDaCidadeNaCentral("Uberlândia"), "Uberlândia");
});

test("fora do mapa: a Central mostra o nome como foi gravado (não esconde)", () => {
  assert.equal(nomeDaCidadeNaCentral("Araguari"), "Araguari");
  assert.equal(nomeDaCidadeNaCentral(" Ituiutaba "), "Ituiutaba");
});

test("o subtítulo, com a lista convertida, diz 'Uberlândia'", () => {
  assert.match(subtituloDaCentral(["Uberlandia"].map(nomeDaCidadeNaCentral)), /da cidade de Uberlândia$/);
});

test("a página aplica a função nos quatro pontos de exibição", () => {
  assert.match(pagina, /subtitulo=\{subtituloDaCentral\(cidades\.map\(nomeDaCidadeNaCentral\)\)\}/);
  assert.match(pagina, /<h3 className="mb-3 font-title text-base font-semibold text-ink">\{nomeDaCidadeNaCentral\(cidade\)\}<\/h3>/);
  assert.match(pagina, /<TabelaLimpa key=\{tc\.cidade\} cidade=\{nomeDaCidadeNaCentral\(tc\.cidade\)\}/);
  assert.match(pagina, /\{nomeDaCidadeNaCentral\(l\.cidade\)\} · \{ROTULO_PORTE\[l\.porte\]\} · \{brl\(l\.valor\)\}/);
});

test("o cálculo continua a receber a lista crua (só a exibição muda)", () => {
  assert.match(pagina, /tabelaLimpaPorCidade\(tabela, cidades, agora\)/);
  assert.match(pagina, /const condicoesPorCidade = cidades\.map\(\(cidade\) => \{/);
  assert.match(pagina, /<div key=\{cidade\} data-testid="avaliadores-condicoes" data-cidade=\{cidade\}>/);
  assert.doesNotMatch(pagina, /tabelaLimpaPorCidade\(tabela, cidades\.map/);
});
