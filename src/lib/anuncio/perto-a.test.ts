/*
  PERTO-A — a tela do "O que tem por perto" (cadastro e página do imóvel). Roda: node --test src/lib/anuncio/perto-a.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MAX_POR_CATEGORIA_PAGINA, ORDEM_CATEGORIAS_PAGINA } from "./proximidades.ts";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

// E1434 (mockup aprovado em 11/12/2026): as categorias do mockup, na ordem do mockup (detalhe em e1434-categorias.test.ts).
test("as categorias do E1434 na ordem fixa e até 3 por categoria", () => {
  assert.deepEqual([...ORDEM_CATEGORIAS_PAGINA], ["saude", "educacao", "mercado", "comer_beber", "bem_estar", "trabalho", "transporte", "lazer"]);
  assert.equal(MAX_POR_CATEGORIA_PAGINA, 3);
});

test("cadastro: três estados (carregando / achou / não achou) e o aviso sem endereço, um por vez", () => {
  const b = ler("components/anuncio/blocos-cadastro.tsx");
  // E145: "não respondeu" (indisponível) é um estado à parte de "não achamos".
  assert.match(b, /const estado = carregando \? "carregando" : temItens \? "achou" : buscou \? \(naoRespondeu \? "indisponivel" : "vazio"\) : "aguardando";/);
  assert.match(b, /Procurando o que tem por perto do endereço…/);
  // E1434: a categoria sai do tipo (categoriaDoLugarProximo), por causa da lista em cache de antes do E1434.
  assert.match(b, /ORDEM_CATEGORIAS_PAGINA\.map\(\(c\) => \{\s*\/\/ O mais perto primeiro; até 3 por categoria\.\s*\/\/ E1434:[^\n]*\n\s*const daCategoria = itens!\.filter\(\(l\) => categoriaDoLugarProximo\(l\) === c\)\.sort\(\(x, y\) => \(x\.distanciaM \?\? Infinity\) - \(y\.distanciaM \?\? Infinity\)\)\.slice\(0, MAX_POR_CATEGORIA_PAGINA\);/);
  assert.match(b, /Não achamos lugares por perto deste endereço, num raio de 2 km\./);
  assert.match(b, /Adicionar um lugar/);
});

test("cadastro: cada lugar no cartão de marcar 'Mostrar no anúncio' (E193, reteste de 30/10) e 'Está errado'", () => {
  const b = ler("components/anuncio/blocos-cadastro.tsx");
  // E605: desligar passa pela confirmação do padrão TOGGLE (ligar segue direto).
  assert.match(b, /<CartaoEscolha\s+papel="switch"\s+on=\{marcado\}\s+onClick=\{\(\) => \(aoDesligar\(marcado\) === "confirmar" \? setConfirmandoOcultar\(true\) : onAlternar\(\)\)\}\s+aria-label=\{`Mostrar \$\{l\.nome\} no anúncio`\}\s+testid="proximidade-mostrar"/);
  assert.match(b, /data-testid="proximidade-errado"[\s\S]{0,40}Está errado/);
  assert.doesNotMatch(b, /aria-pressed=\{marcado\}/);
});

test("página do imóvel: agrupada pelas categorias, na mesma ordem; continua no máximo 4 antes do aceite", () => {
  const p = ler("components/property/location-nearby.tsx");
  // E1434: as categorias com lugar, na ordem fixa (categoriasPresentes = ORDEM_CATEGORIAS_PAGINA filtrada), com o filtro.
  assert.match(p, /const categorias = categoriasPresentes\(proximities\);/);
  assert.match(p, /\{mostradas\.map\(\(c\) => \{/);
  assert.match(p, /data-testid=\{`perto-cat-\$\{c\}`\}/);
  assert.match(p, /const MAX_POIS_PUBLICOS = 4;/);
});
