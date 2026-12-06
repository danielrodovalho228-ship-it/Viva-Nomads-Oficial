/*
  H8 (decisão do Daniel, 05/12): na página inicial, os perfis de "Para quem é" tinham números decorativos "01", "02",
  "03" e "04" ao lado (a coluna de 1/12 com `0{i + 1}`). Saem os números: os perfis ficam sem a contagem decorativa, e o
  texto ocupa a coluna que era deles (3 + 9 = 12). A trava prende o bloco dos perfis sem nenhuma contagem — nem pelo
  índice do map, nem escrita à mão, nem por padStart/toLocaleString — e sem a coluna vazia. A prova no navegador, a 390 e
  a 1280, é a spec t2284.
  Roda: node --test src/lib/estilo/h8-perfis-sem-numeros.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const pagina = fonteSemComentarios(readFileSync(new URL("../../app/(public)/page.tsx", import.meta.url), "utf8"));
const i = pagina.indexOf("{PERSONAS.map(");
const bloco = pagina.slice(i, pagina.indexOf("</section>", i));

test("H8: os perfis de 'Para quem é' não têm números decorativos (01–04)", () => {
  assert.ok(i > 0, "falta a lista de perfis");
  // O map dos perfis não usa o índice para nada além da alternância das linhas (i % 2).
  const usosDoIndice = [...bloco.matchAll(/\bi\b/g)].length;
  const alternancia = [...bloco.matchAll(/\bi % 2 === 1\b/g)].length;
  assert.equal(usosDoIndice, 1 + alternancia, "o índice só serve à alternância das linhas (mais a sua declaração no map)");
  assert.doesNotMatch(bloco, /\{\s*\w+\s*\+\s*1\s*\}|padStart|toLocaleString|String\(\s*\w+\s*\+/, "nenhuma contagem calculada");
  assert.doesNotMatch(bloco, />\s*0?[1-9]\s*</, "nenhum número escrito à mão");
  assert.doesNotMatch(bloco, /tabular-nums/, "nem o estilo da contagem");
  assert.doesNotMatch(bloco, /list-decimal|counter\(|counter-|\[[^\]]*\]\[i\]/, "nem contagem por CSS ou por lista de rótulos indexada");
  // Do perfil, o cartão lê só o que é dele: o id (a foto), o título, o período e o texto.
  const campos = [...new Set([...bloco.matchAll(/\bp\.(\w+)/g)].map((m) => m[1]))].sort();
  assert.deepEqual(campos, ["id", "period", "text", "title"]);
});

test("H8: sem a coluna vazia — a foto (3) e o texto (9) ocupam as 12 colunas", () => {
  assert.doesNotMatch(bloco, /sm:col-span-1\b/);
  assert.match(bloco, /<div className="sm:col-span-3 sm:\[direction:ltr\]">\s*<BrandImage/);
  assert.match(bloco, /<div className="sm:col-span-9 sm:\[direction:ltr\]">\s*<div className="flex flex-wrap items-center gap-3">\s*<h3/);
});
