/**
 * LG-1, fecho do menu, frente (b): a definição guardada do Daniel, relayada pelo Gerente em 18/12/2026. O logótipo oficial
 * é SÓ o nome «Viva Nomads», com espaço, intacto e igual em todo o site. Nunca leva símbolo, nunca é redesenhado e nunca
 * aparece colado como «VivaNomads».
 * Na ronda de prova das 12h de 18/12, a faixa do painel (e o site público) mostrava o símbolo «N» seguido de «VivaNomads».
 * A fonte única é o `Logo` de components/ui/logo.tsx (faixa do painel, navegação, rodapé, entrada, cadastro).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

const LOGO = fonteSemComentarios(readFileSync("src/components/ui/logo.tsx", "utf8"));

test("LG-1 1. o logótipo não leva símbolo: sem a imagem vn-mark, sem BrandMark e sem next/image", () => {
  assert.doesNotMatch(LOGO, /vn-mark/, "sem o ficheiro do símbolo");
  assert.doesNotMatch(LOGO, /BrandMark/, "sem a peça do símbolo");
  assert.doesNotMatch(LOGO, /from "next\/image"/, "sem imagem nenhuma no logótipo");
  assert.doesNotMatch(LOGO, /<Image\b|<img\b|<svg\b/, "nada desenhado ao lado do nome");
});

test("LG-1 2. o nome escreve-se «Viva Nomads», com o espaço entre as duas palavras", () => {
  assert.match(LOGO, />Viva<\/span>\{" "\}<span[^>]*>Nomads<\/span>/, "«Viva», um espaço, «Nomads»");
  assert.doesNotMatch(LOGO, /VivaNomads/, "nunca colado, nem no nome acessível");
  assert.match(LOGO, /rotulo = "Viva Nomads — página inicial"/, "o nome acessível contém o texto visível");
  assert.match(LOGO, /aria-label="Viva Nomads" role="img"/, "a forma sem link também");
});

function ficheiros(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? ficheiros(p) : /\.tsx$/.test(n) ? [p] : [];
  });
}

test("LG-1 3. quem usa o Logo não lhe dá um nome acessível colado («VivaNomads»)", () => {
  const colados = ficheiros("src").filter((f) => /<Logo\b[^>]*rotulo="[^"]*VivaNomads/.test(readFileSync(f, "utf8")));
  assert.deepEqual(colados, []);
});
