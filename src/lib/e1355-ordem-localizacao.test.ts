/*
  E1355 (ORDEM-DUET-2167, decisão do Daniel pelo uso real): na página do anúncio, a Localização sobe para logo a seguir
  à Visão geral e as Comodidades descem para o lugar dela. Ordem nova, nas abas e no fluxo das secções (uma marcação
  só para as duas larguras): Visão geral, Localização, Disponibilidade, Comodidades, Avaliações (e o Proprietário fecha).
  Roda: node --test src/lib/e1355-ordem-localizacao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { secoesDoImovel } from "./imovel-pagina.ts";

const ORDEM = ["visao-geral", "localizacao", "disponibilidade", "comodidades", "avaliacoes", "proprietario"];
const pagina = fonteSemComentarios(readFileSync(new URL("../app/(public)/imoveis/[id]/property-detail.tsx", import.meta.url), "utf8"));

test("E1355 (a): a barra de separadores segue a ordem nova", () => {
  assert.deepEqual(secoesDoImovel({ avaliacoes: 2, temDono: true }).map((s) => s.id), ORDEM);
  assert.deepEqual(
    secoesDoImovel({ avaliacoes: 0, temDono: false }).map((s) => s.rotulo),
    ["Visão geral", "Localização", "Disponibilidade", "Comodidades", "Avaliações"],
  );
});

test("E1355 (b): as secções da página vêm na mesma ordem das abas", () => {
  const pos = ORDEM.map((id) => pagina.indexOf(`<div id="${id}"`));
  assert.ok(pos.every((p, i) => p > 0 && (i === 0 || p > pos[i - 1])), `ordem ${ORDEM.map((id, i) => `${id}@${pos[i]}`).join(", ")}`);
});

test("E1355 (c): o mapa é a primeira coisa depois da Visão geral", () => {
  const fimVisao = pagina.indexOf('<div id="localizacao"');
  const entre = pagina.slice(pagina.indexOf('<div id="visao-geral"'), fimVisao);
  assert.doesNotMatch(entre, /<AmenitiesGrid|<AvailabilityCalendar/);
  assert.match(pagina.slice(fimVisao, pagina.indexOf('<div id="disponibilidade"')), /<LocationNearby/);
});

// Mordida da Pista 3 (ORDEM-DUET-2169): (a) prende a função e (b) a marcação, mas a barra que a página DESENHA podia
// sair noutra ordem sem que nada visse (a página reordenando a lista no sítio, ou a NavSecoes a ordená-la).
test("E1355 (d): a barra desenhada é a de secoesDoImovel, na ordem dela — nem a página nem a NavSecoes reordenam", () => {
  assert.match(pagina, /<NavSecoes secoes=\{secoesDoImovel\(\{ avaliacoes: [^}]*\}\)\} \/>/);
  const nav = fonteSemComentarios(readFileSync(new URL("../components/property/nav-secoes.tsx", import.meta.url), "utf8"));
  assert.match(nav, /\{secoes\.map\(\(s\) => \(/, "as abas saem de secoes.map, na ordem recebida");
  assert.doesNotMatch(nav, /\b(sort|reverse|toSorted|toReversed)\(/, "a NavSecoes não reordena as abas");
});
