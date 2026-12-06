/*
  Central → Avaliadores — fecho da Pista 3 (mordida do PR 4320). Lista FECHADA: nenhum texto da página mostra a cidade
  crua. A mordida achou um quinto ponto que o PR não cobre — o título de cada cidade em "Avaliadores sugeridos por
  cidade" (rodízio) mostra {cidade} cru, e "Uberlandia" sai sem acento. A prova no ecrã é a t2253.
  Roda: node --test src/lib/vistoria/central-grafia-cidade-fecho.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pagina = readFileSync(new URL("../../app/(dashboard)/admin/avaliadores/page.tsx", import.meta.url), "utf8");

test("nenhum título de cidade mostra o nome cru (condições, rodízio e qualquer outro <h3>)", () => {
  const crus = pagina.match(/>\{(?:\w+\.)?cidade\}</g) ?? [];
  assert.deepEqual(crus, [], "use nomeDaCidadeNaCentral(...) em todo texto que mostra a cidade");
});

test("a função vem do módulo da Central, sem sombra local com o mesmo nome", () => {
  assert.equal(pagina.split("nomeDaCidadeNaCentral =").length - 1, 0);
  assert.equal(pagina.split("function nomeDaCidadeNaCentral").length - 1, 0);
  assert.match(pagina, /import \{[^}]*\bnomeDaCidadeNaCentral\b[^}]*\} from "@\/lib\/vistoria\/central-cartoes";/);
});
