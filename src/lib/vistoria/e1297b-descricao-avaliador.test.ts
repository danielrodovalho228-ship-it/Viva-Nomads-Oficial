/*
  E1297 (b) — o perfil público do avaliador (ex.: /avaliadores/UDI-003) partilhava com a descrição GENÉRICA da home (o
  generateMetadata dava só o título). Passa a ter descrição própria, com o número e a cidade — e o perfil do piloto (sem
  credenciamento) nunca se diz "credenciado", como já acontece no título (E1075).
  Roda: node --test src/lib/vistoria/e1297b-descricao-avaliador.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { descricaoDoAvaliador } from "./descricao-avaliador.ts";

const pagina = readFileSync(new URL("../../app/(public)/avaliadores/[numero]/page.tsx", import.meta.url), "utf8");

test("credenciado: descrição própria com o número e a cidade (grafia oficial)", () => {
  const d = descricaoDoAvaliador({ numero: "UDI-003", cidade: "Uberlandia", credenciado: true });
  assert.match(d, /^Avaliador credenciado nº UDI-003 da Viva Nomads em Uberlândia/);
  assert.doesNotMatch(d, /Imóveis mobiliados para morar por meses/);
});

test("perfil do piloto: nunca 'credenciado'", () => {
  const d = descricaoDoAvaliador({ numero: "UDI-003", cidade: "Uberlândia", credenciado: false });
  assert.match(d, /^Avaliador nº UDI-003 da Viva Nomads em Uberlândia/);
  assert.doesNotMatch(d, /credenciado/);
});

test("sem cidade: a frase não deixa 'em' solto", () => {
  const d = descricaoDoAvaliador({ numero: "UDI-003", cidade: "", credenciado: true });
  assert.doesNotMatch(d, / em [:.]|em\s*$| em :/);
  assert.match(d, /^Avaliador credenciado nº UDI-003 da Viva Nomads:/);
});

test("a página devolve a descrição própria no generateMetadata do perfil", () => {
  const meta = pagina.slice(pagina.indexOf("export async function generateMetadata"), pagina.indexOf("export default async function"));
  assert.match(meta, /descricaoDoAvaliador\(\{ numero: n, cidade: \(credenciado \?\? piloto\)!\.cidade, credenciado: !!credenciado \}\)/);
  assert.match(meta, /return \{ title: titulo, description,/);
});
