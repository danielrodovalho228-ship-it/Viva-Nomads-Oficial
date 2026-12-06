/*
  E1342 (achado do Daniel no uso real, 05/12, com prints do celular): na ficha do imóvel, ao rolar, a barra de abas fixa
  (Visão geral / … / Disponibilidade / Localização / Avaliações / Proprietário) ficava por cima do conteúdo, com uma linha
  de texto cortada a meio. Causa: o empilhamento das barras fixas. As abas prendiam-se a top-18 (72 px), a altura do
  cabeçalho do SITE; no modo app (Android/iPhone, <html data-app>) o cabeçalho do site some e o do app (AppHeader) tem
  48 px (h-12) — entre os 48 e os 72 px ficava uma faixa sem barra por onde o conteúdo passava, cortado.
  Correção: uma variável só, --topo-fixo, com a altura do cabeçalho preso em cada modo (4.5rem no site, 3rem no app), e
  as abas presas a top-(--topo-fixo). A prova no navegador, a 390, é a spec t2278.
  Roda: node --test src/components/property/e1342-abas-fixas-no-app.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

const ler = (f: string) => fonteSemComentarios(readFileSync(new URL(f, import.meta.url), "utf8"));
const abas = ler("./nav-secoes.tsx");
const appHeader = ler("../app/app-header.tsx");
const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8").split("/*").map((p, k) => (k === 0 ? p : p.slice(p.indexOf("*/") + 2))).join("");

test("as abas da ficha prendem-se à altura do cabeçalho preso do modo em que se está (--topo-fixo), não a 72 px fixos", () => {
  assert.match(abas, /className="sticky top-\(--topo-fixo\) z-20 /);
  assert.doesNotMatch(abas, /\btop-18\b/);
});

test("--topo-fixo vale a altura do cabeçalho do site (4.5rem) e, no app, a do AppHeader (3rem = h-12)", () => {
  assert.match(css, /:root\s*\{[^}]*--topo-fixo:\s*4\.5rem;/);
  assert.match(css, /html\[data-app\]\s*\{[^}]*--topo-fixo:\s*3rem;/);
  // O AppHeader continua preso no topo com 48 px (h-12): se mudar, --topo-fixo do app tem de mudar com ele.
  assert.match(appHeader, /className="app-only-flex sticky top-0 z-30 h-12 /);
});
