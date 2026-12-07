/*
  ORDEM-DUET-2134/2136 — a regra FOTO da varredura (fixture varredura-pagina.ts) apontava "área de foto vazia
  (aspect-ratio 16 / 9)" sobre o quadro do mapa do anúncio (t671 e t696 no lab-critico 47735817629 do 4425).
  Causa: o E1354 (PR #4437) deixou o quadro, sem a chave da CARTO, só com o aviso de estado do E419
  (<div role="status" data-testid="mapa-indisponivel">, com texto); o laboratório nasce sem a chave de propósito (t258).
  Cura na ferramenta de prova: uma caixa de proporção fixa cujo conteúdo é um aviso de estado DECLARADO (role="status"
  com texto, na própria caixa ou dentro dela) não é um espaço de foto por preencher.
  Sem enfraquecer o resto: a caixa vazia continua a ser achado, o aviso sem texto não livra, um role="status" num
  ANTEPASSADO (os esqueletos de carregamento) não livra, e o quadro do mapa não vira exceção por nome — a trava da
  T249 (src/lib/ci/t249-mapa-sem-base.test.ts, varredura.ts) segue intacta. Nada de ícone para enganar a varredura.
  Roda: node --test tests/laboratorio/e1354-foto-aviso-de-estado.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const fixture = readFileSync("tests/e2e/fixtures/varredura-pagina.ts", "utf8");
const blocoFoto = fixture.slice(fixture.indexOf("// FOTO:"), fixture.indexOf("// TEXTO:"));
const mapa = readFileSync("src/components/property-map.tsx", "utf8");

const EXCECAO =
  /\[el, \.\.\.Array\.from\(el\.querySelectorAll\("\[role='status'\]"\)\)\]\.some\(\(n\) => n\.matches\("\[role='status'\]"\) && \(n\.textContent \?\? ""\)\.trim\(\)\.length > 0\)/;

test("a caixa de proporção fixa com aviso de estado declarado (role=status, com texto) não é foto vazia", () => {
  assert.ok(blocoFoto.length > 0 && blocoFoto.includes("const temMidia ="), "o bloco FOTO existe");
  assert.match(blocoFoto, EXCECAO);
  // A exceção é uma via de "temMidia": dentro da MESMA expressão (um só `;`, no fim), não instrução solta depois dela.
  const expr = blocoFoto
    .slice(blocoFoto.indexOf("const temMidia ="), blocoFoto.indexOf("if (!temMidia) foto.push("))
    .split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n").trim();
  assert.match(expr, EXCECAO);
  assert.equal((expr.match(/;/g) ?? []).length, 1, "a expressão de temMidia termina num único `;`");
  assert.ok(expr.endsWith(";"), "e o `;` é o último caractere");
  assert.match(expr, /\|\|\s*\[el, \.\.\.Array\.from\(el\.querySelectorAll\("\[role='status'\]"\)\)\]/, "ligada por ||");
});

test("só o aviso com texto, na caixa ou dentro dela, livra a caixa — antepassado com role=status não conta", () => {
  // Nada de subir na árvore: os esqueletos (skeleton.tsx) põem role=status no contentor das caixas 4/3.
  assert.doesNotMatch(blocoFoto, /closest\(\s*["'`][^"'`]*role/);
  // O aviso vazio (região viva sem texto) não livra: a exceção exige texto.
  assert.match(blocoFoto, /n\.matches\("\[role='status'\]"\) && \(n\.textContent \?\? ""\)\.trim\(\)\.length > 0/);
  // Uma única exceção por estado declarado: o seletor aparece só na exceção (procura e conferência).
  assert.equal((blocoFoto.match(/\[role='status'\]/g) ?? []).length, 2);
});

test("o quadro do mapa não vira exceção por nome, e a caixa vazia continua a ser achado", () => {
  assert.doesNotMatch(blocoFoto, /mapa-quadro|mapa-indisponivel|mapa-imovel|leaflet|sem-chave|data-mapa-base/i);
  assert.match(blocoFoto, /!!el\.querySelector\("video, canvas, iframe, svg"\)/);
  assert.match(blocoFoto, /if \(!temMidia\) foto\.push\(`área de foto vazia \(aspect-ratio \$\{cs\.aspectRatio\}\): \$\{desc\(el\)\}`\);/);
});

test("o aviso do mapa indisponível é o estado declarado que a exceção reconhece (role=status, com texto)", () => {
  assert.match(mapa, /<div role="status" data-testid="mapa-indisponivel"[^>]*>\s*\n\s*<p>\{TEXTO_MAPA_INDISPONIVEL\}/);
  assert.match(mapa, /export const TEXTO_MAPA_INDISPONIVEL = "Não foi possível carregar o mapa agora\.";/);
});

test("nada de ícone para enganar a varredura: o aviso só tem texto e o botão", () => {
  const ini = mapa.indexOf("export function MapaIndisponivel(");
  const aviso = mapa.slice(ini, mapa.indexOf("\n}\n", ini));
  assert.ok(ini >= 0 && aviso.length > 0, "o aviso existe");
  const tags = new Set(Array.from(aviso.matchAll(/<([A-Za-z][\w.]*)/g), (m) => m[1]));
  assert.deepEqual([...tags].sort(), ["button", "div", "p"]);
  assert.doesNotMatch(aviso, /<svg|<img|<canvas|backgroundImage|bg-\[url/);
});
