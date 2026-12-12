/*
  Pista 3 (mordida do #4564, ordem 2404): três sobreviventes da 1.ª passada nas regras puras.
    P5  a precedência do preço do URL: `?orcamento=` (o do herói) vale antes de `?preco=` — como a leitura de antes;
    P24 o nome oficial respeita a UF escrita: há homônimos com grafias oficiais diferentes (Goiana/PE × Goianá/MG,
        Iporá/GO × Iporã/PR);
    P26 a UF no fim do texto ("Uberaba - MG", "sao paulo, sp") é lida: o título dá o nome da cidade, sem o sufixo.
  Roda: node --test src/lib/busca/e1406-filtros-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { precoDaUrl } from "./painel-filtros.ts";
import { nomeDoLocalNoTitulo } from "./cidades-da-busca.ts";

const MUN = JSON.parse(readFileSync(new URL("../../data/municipios-ibge.json", import.meta.url), "utf8")) as Record<string, string[]>;

test("P5 — com ?orcamento= e ?preco= os dois, vale o do herói (orcamento), como antes", () => {
  assert.deepEqual(precoDaUrl(new URLSearchParams("orcamento=2500&preco=3500")), { maxPrice: 2500, minPrice: 0 });
  assert.deepEqual(precoDaUrl(new URLSearchParams("preco=3500")), { maxPrice: 3500, minPrice: 0 });
});

test("P24 — com a UF escrita, o nome oficial é o daquela UF (homônimos com grafias diferentes)", () => {
  assert.equal(nomeDoLocalNoTitulo("goiana - PE", MUN), "Goiana");
  assert.equal(nomeDoLocalNoTitulo("goiana - MG", MUN), "Goianá");
  assert.equal(nomeDoLocalNoTitulo("ipora/GO", MUN), "Iporá");
  assert.equal(nomeDoLocalNoTitulo("ipora, pr", MUN), "Iporã");
  // UF que não tem a cidade: não inventa um nome de outra UF; fica como foi escrito.
  assert.equal(nomeDoLocalNoTitulo("goiana - SP", MUN), "goiana - SP");
});

test("P26 — a UF no fim do texto é lida e sai do título", () => {
  assert.equal(nomeDoLocalNoTitulo("Uberaba - MG", MUN), "Uberaba");
  assert.equal(nomeDoLocalNoTitulo("sao paulo, sp", MUN), "São Paulo");
  assert.equal(nomeDoLocalNoTitulo("SANTOS/SP", MUN), "Santos");
});
