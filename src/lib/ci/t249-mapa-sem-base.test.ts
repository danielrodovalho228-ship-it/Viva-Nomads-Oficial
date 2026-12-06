/*
  ORDEM-DUET-2030 — a T249 flaky (b-cobertura, "Anúncio com 17 fotos @1280": "fim: 'Leaflet' coberto por div 'Não foi
  possível carregar o mapa agora.'"). Causa: o laboratório é construído SEM a chave da CARTO (de propósito, t258); sem
  mapa-base, o PropertyMap desenha o Leaflet e põe o aviso do E419 por cima (z-[500], não fixo). Os controles do próprio
  Leaflet (o link "Leaflet" da atribuição e o zoom) ficam por baixo do aviso. A varredura só os vê quando o mapa cai na
  janela no "fim" da página — depende da altura da página: flaky. Em produção há chave: o aviso só aparece quando o mapa
  falha, e aí o Leaflet sai (MapaIndisponivel no lugar dele) — nada fica por baixo.
  Disposição: QUARENTENA estreita com prazo. Na varredura, os controles DENTRO do quadro do mapa SEM mapa-base não contam
  no critério b, até o produto deixar de desenhar os controles do Leaflet quando não há mapa-base (pedido ao Gerente).
  Trava: a exceção é só essa (o quadro do mapa e data-mapa-base=sem-chave), com o prazo escrito; nada mais sai da conta.
  Roda: node --test src/lib/ci/t249-mapa-sem-base.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const F = readFileSync("tests/e2e/fixtures/varredura.ts", "utf8");
const corpo = F.slice(F.indexOf("export async function controlesCobertos"));
const laco = corpo.slice(corpo.indexOf("for (const el of Array.from(document.querySelectorAll<HTMLElement>(SEL)))"));

test("a quarentena é só o quadro do mapa sem mapa-base, no laço dos controles, com o prazo escrito", () => {
  assert.match(F, /QUARENTENA \(ORDEM-DUET-2030\)[^\n]*\n[^\n]*prazo: /, "a marca e o prazo, no comentário");
  assert.match(laco, /\n        if \(el\.closest\("\[data-testid='mapa-quadro'\]"\)\?\.querySelector\("\[data-mapa-base='sem-chave'\]"\)\) continue;\n/);
  assert.equal((F.match(/mapa-quadro/g) ?? []).length, 1, "uma exceção só");
  assert.equal((F.match(/sem-chave/g) ?? []).length, 1, "só o caso sem mapa-base (com a chave, os controles contam)");
});
