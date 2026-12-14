/*
  Prova das 18h (Gerente, 14/12/2026), dois pontos:
   1. Home: o passo 4 chamava-se "Conferência de entrada"; pela regra da vistoria (CK-22 do Daniel, estendida pelo Gerente
      a todo o texto que nomeie a vistoria de entrada e de saída) passa a "Vistoria de entrada". A prova citou ainda, no
      passo 3, "descontado só o que a conferência mostrar": a frase não existe na main nem em produção (o passo 3 fala só
      da caução e do contrato); a guarda impede que entre. O resto do texto da caução fica até à troca do modelo.
   2. /para-proprietarios: a base da taxa é "o valor mensal × os meses do período", nunca "do valor do contrato". A main já
      diz a base provada; a guarda tranca-a na página e nas peças que ela mostra.
  Roda: node --test src/lib/home-vistoria-taxa-guardas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { INTRO_ESCADA_TAXAS, escadaTaxasItens } from "./cobranca/regra.ts";

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(rel, import.meta.url), "utf8"));
const home = ler("../app/(public)/page.tsx");

test("1. home: o passo 4 é 'Vistoria de entrada' e nenhum passo diz 'conferência' da vistoria", () => {
  const passos = home.slice(home.indexOf('data-testid="passos-home"'), home.indexOf("</div>", home.indexOf('data-testid="passos-home"')));
  const titulos = [...passos.matchAll(/<Step n="(\d)"[^>]*title="([^"]+)"/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(titulos.map(([n]) => n), ["1", "2", "3", "4"]);
  assert.equal(titulos[3][1], "Vistoria de entrada");
  assert.doesNotMatch(passos, /Confer[êe]ncia de entrada|o que a confer[êe]ncia mostrar/i);
});

test("2. /para-proprietarios: a taxa sobre o valor mensal × os meses do período, nunca 'do valor do contrato'", () => {
  const pagina = ler("../app/(public)/para-proprietarios/page.tsx");
  assert.match(pagina, /sobre o valor mensal × os meses do período/);
  for (const rel of [
    "../app/(public)/para-proprietarios/page.tsx",
    "../components/precos/comparativo-precos.tsx",
    "../config/compare-precos.ts",
    "../components/institucional/cartoes-valor-proprietarios.tsx",
  ]) {
    assert.doesNotMatch(ler(rel), /valor (total )?do contrato|sobre o contrato/i, rel);
  }
  // Os textos da escada que a página mostra (lib/cobranca/regra.ts).
  assert.doesNotMatch(`${INTRO_ESCADA_TAXAS} ${JSON.stringify(escadaTaxasItens())}`, /valor (total )?do contrato|sobre o contrato/i);
});
