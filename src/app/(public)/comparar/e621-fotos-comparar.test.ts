/* Roda: node --test "src/app/(public)/comparar/e621-fotos-comparar.test.ts"
  E621 (prova ao vivo de 05/11): em /comparar a tabela vinha com as colunas dos imóveis SEM FOTO. Cada coluna abre com a
  foto principal do imóvel na proporção dos cartões do site (4:3, raio de 12 px) e leva ao anúncio; sem foto, o espaço
  reservado padrão (PhotoPlaceholder) — nunca uma coluna sem o bloco da foto.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const s = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const ini = s.indexOf('data-testid="comparar-coluna"');
const coluna = s.slice(ini, s.indexOf("Tirar da comparação", ini));

test("E621: cada coluna tem o bloco da foto 4:3 com raio de 12 px, antes do título", () => {
  assert.match(coluna, /data-testid="comparar-foto"/);
  assert.match(coluna, /aspect-\[4\/3\]/);
  assert.match(coluna, /rounded-xl/);
  assert.ok(coluna.indexOf('data-testid="comparar-foto"') < coluna.indexOf("{p.title}"), "a foto vem antes do título");
});

test("E621: foto principal quando há; sem foto, o espaço reservado padrão (nunca coluna sem o bloco)", () => {
  assert.match(coluna, /fotoPrincipal\(p\) \?/);
  assert.match(coluna, /<BrandImage/);
  assert.match(coluna, /<PhotoPlaceholder/);
  assert.match(s, /export function fotoPrincipal|function fotoPrincipal/);
});

test("Varredura 16 (768/1280): as colunas dos imóveis dividem a largura por igual — as fotos 4:3 ficam da mesma altura", () => {
  // A tabela em layout automático dava a cada coluna a largura do próprio título (190/176/159 px a 768): foto mais alta
  // numa coluna que na outra e títulos desalinhados. Cada coluna pede a mesma fração; no celular segue o min-w-40.
  const th = s.slice(s.lastIndexOf("<th", ini), ini);
  assert.match(th, /style=\{\{ width: `\$\{100 \/ imoveis\.length\}%` \}\}/);
});

test("E1337: as fotos da comparação carregam já (priority) — o corte lateral do html (4354) parte o carregamento preguiçoso da coluna fora do ecrã", () => {
  // A 390 px a terceira coluna fica fora do ecrã, dentro da caixa que rola (comparar-rolagem). O html e o body cortam o
  // excesso lateral (overflow-x: clip, 4354) e esse corte recorta a interseção do carregamento preguiçoso: a foto nunca
  // chegava. São 2 ou 3 fotos da primeira pintura: carregam já. A regra global do corte fica como está.
  const foto = coluna.slice(coluna.indexOf("<BrandImage"), coluna.indexOf("/>", coluna.indexOf("<BrandImage")));
  assert.match(foto, /\spriority(\s|=\{true\})/, "a BrandImage da coluna leva priority (loading eager)");
  assert.match(s, /data-testid="comparar-rolagem"/, "a tabela segue na sua caixa de rolagem horizontal");
  assert.match(s.slice(s.indexOf('data-testid="comparar-rolagem"') - 120, s.indexOf('data-testid="comparar-rolagem"')), /overflow-x-auto/);
});
