/*
  Pista 3 (mordida da ORDEM-2325) — o "5.000+" do E1395 no alcance todo, não só na folha: a fronteira dos 5 mil, as
  buscas salvas (chave e resumo), o alerta por e-mail (o mínimo, o teto que vence, o valor fora da faixa) e a página
  (teto e mínimo nunca juntos; limpar o preço, ampliar a busca e a descrição com preço levam o mínimo também).
  Sem estes casos, 10 mutantes do alcance passavam a suíte (P2, P5–P9, P11–P14).
  Roda: node --test src/lib/busca/e1395-preco-minimo-alcance.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { FILTROS_PAINEL_VAZIOS, passaNoPainel, type FiltrosPainel } from "./painel-filtros.ts";
import { normalizarBusca, resumoDaBusca } from "./buscas-salvas.ts";
import { imovelBateComBusca, type ImovelParaAlerta } from "./alerta-busca.ts";

const imovelFiltravel = (preco: number) =>
  ({ monthlyPrice: preco, condoFee: 0, utilitiesMode: "incluso", utilitiesEstimate: 0, bedrooms: 1, bathrooms: 1 }) as unknown as Parameters<typeof passaNoPainel>[0];
const alerta = (preco: number): ImovelParaAlerta => ({
  id: "11111111-1111-4111-8111-111111111111",
  title: "Casa T1395",
  city: "Uberlândia",
  neighborhood: "Centro",
  propertyType: "Casa",
  monthlyPrice: preco,
  bedrooms: 2,
  minPeriodDays: 30,
  maxGuests: 2,
  availableFrom: "2026-11-01",
  furnished: true,
  petsAllowed: true,
  tagHomeOffice: true,
  readyToLiveBadge: true,
});

test("A1: '5.000+' é 5 mil OU MAIS — o imóvel de exatamente 5 mil entra", () => {
  const f = { ...FILTROS_PAINEL_VAZIOS, minPrice: 5000 } as FiltrosPainel;
  assert.equal(passaNoPainel(imovelFiltravel(5000), f), true);
  assert.equal(passaNoPainel(imovelFiltravel(4999), f), false);
});

test("A2: buscas salvas — o mínimo fica na busca normalizada e no resumo", () => {
  assert.match(normalizarBusca("local=Uberl%C3%A2ndia&precomin=5000&lixo=1"), /(^|&)precomin=5000(&|$)/);
  assert.match(resumoDaBusca("local=Uberlândia&precomin=5000"), /a partir de R\$\s?5\.000/);
});

test("A3: alerta por e-mail — o mínimo filtra; com teto, o teto vence; fora da faixa não vale", () => {
  assert.equal(imovelBateComBusca("local=Uberlândia&precomin=5000", alerta(5200)), true);
  assert.equal(imovelBateComBusca("local=Uberlândia&precomin=5000", alerta(4800)), false);
  assert.equal(imovelBateComBusca("local=Uberlândia&precomin=5000&preco=3500", alerta(3000)), true, "com teto, o teto vence");
  assert.equal(imovelBateComBusca("local=Uberlândia&precomin=5000&preco=3500", alerta(5200)), false, "com teto, o teto vence");
  assert.equal(imovelBateComBusca("local=Uberlândia&precomin=280", alerta(250)), true, "mínimo fora da faixa (300 a 50 mil) não vale");
});

test("A4: a página — limpar o preço, ampliar e a descrição com preço levam o mínimo", () => {
  const b = fonteSemComentarios(readFileSync(new URL("../../app/(public)/buscar/search-client.tsx", import.meta.url), "utf8"));
  // Asserção alterada (E1406, 11/12): na URL o mínimo e o teto voltam JUNTOS (precoDaUrl); só um mínimo acima do teto
  // cai (o teto vence). Antes qualquer teto apagava o mínimo — era o defeito E1406.
  assert.match(b, /const preco = precoDaUrl\(sp\);/, "a leitura do URL é a de precoDaUrl");
  const ampliar = b.slice(b.indexOf("function ampliarBusca()"), b.indexOf("}", b.indexOf("function ampliarBusca()")));
  assert.match(ampliar, /setMaxPrice\(0\);\s*setMinPrice\(0\);/, "ampliar a busca leva o mínimo");
  const descricao = b.slice(b.indexOf("function aplicarDescricao("), b.indexOf("if (f.minBedrooms)", b.indexOf("function aplicarDescricao(")));
  assert.match(descricao, /setMaxPrice\(f\.maxPrice\);\s*setMinPrice\(0\);/, "a descrição com teto tira o mínimo");
  assert.match(b, /chave === "maxPrice"\) \{\s*setMaxPrice\(0\);\s*setMinPrice\(0\);/, "tirar o preço tira o mínimo");
});
