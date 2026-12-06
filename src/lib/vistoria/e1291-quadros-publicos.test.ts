/*
  E1291 (ESPEC-E1291 v5) — a função pura que monta os quadros de "Valores de referência" da página de recrutamento, e o
  auxiliar da pertença ao mapa de nomes.
   • Z2 (forma do D-A): linha no futuro não aparece; porte com linha antiga e mais nova → só a mais nova; cidade com
     todas as linhas no futuro → sem quadro; a mesma cidade com e sem acento → um quadro só; dois quadros por ordem
     alfabética, com a cidade que vem depois semeada primeiro (o leitor da grafia entra por parâmetro, porque o mapa de
     produção tem só Uberlândia).
   • Z4: a cidade fora do mapa não tem quadro e deixa uma linha de diagnóstico; a pertença ao mapa é `grafiaConhecida`
     (sobre o MESMO mapa de `grafiaDaCidade`, que continua a devolver o texto como veio).
  Roda: node --test src/lib/vistoria/e1291-quadros-publicos.test.ts
*/
import assert from "node:assert/strict";
import { test } from "node:test";
import { quadrosPublicosDePreco, tituloValoresDeReferencia } from "./vitrine-avaliadores.ts";
import { grafiaConhecida, grafiaDaCidade } from "../cidades.ts";
import type { LinhaPreco, Porte } from "./regras.ts";

const AGORA = new Date("2026-12-03T12:00:00Z");
const linha = (cidade: string, porte: Porte, valor: number, vigenteDesde: string): LinhaPreco =>
  ({ cidade, porte, valor, incluiTexto: null, vigenteDesde, retornoDias: null, retornoPercentual: null }) as LinhaPreco;
const PASSADO = "2026-01-01T00:00:00Z";
const FUTURO = "2027-06-01T00:00:00Z";
const DUAS: (c: string) => string | null = (c) => ({ uberlandia: "Uberlândia", araguari: "Araguari" })[c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()] ?? null;
const calado = () => {};

test("Z4: grafiaConhecida — a cidade do mapa dá a grafia; fora do mapa dá null (grafiaDaCidade continua a devolver o texto)", () => {
  assert.equal(grafiaConhecida("Uberlandia"), "Uberlândia");
  assert.equal(grafiaConhecida("  UBERLÂNDIA "), "Uberlândia");
  assert.equal(grafiaConhecida("Araguari"), null);
  assert.equal(grafiaConhecida(""), null);
  assert.equal(grafiaConhecida(null), null);
  assert.equal(grafiaDaCidade("Araguari"), "Araguari", "o auxiliar de sempre não muda");
});

test("título P2: Valores de referência em {cidade}", () => {
  assert.equal(tituloValoresDeReferencia("Uberlândia"), "Valores de referência em Uberlândia");
});

test("Z2: uma linha com vigência no futuro não aparece; o porte com linha antiga e mais nova mostra só a mais nova", () => {
  const tabela = [
    linha("Uberlandia", "estudio", 160, "2026-02-01T00:00:00Z"),
    linha("Uberlandia", "estudio", 175, "2026-10-01T00:00:00Z"),
    linha("Uberlandia", "q1_2", 260, PASSADO),
    linha("Uberlandia", "q3_mais", 999, FUTURO),
  ];
  const q = quadrosPublicosDePreco(tabela, AGORA, grafiaConhecida, calado);
  assert.equal(q.length, 1);
  assert.equal(q[0].cidade, "Uberlândia");
  assert.deepEqual(q[0].linhas.map((l) => [l.porte, l.valor]), [["estudio", 175], ["q1_2", 260]]);
});

test("Z2: uma cidade com todas as linhas no futuro não tem quadro", () => {
  const q = quadrosPublicosDePreco([linha("Araguari", "estudio", 140, FUTURO), linha("Uberlandia", "q1_2", 250, PASSADO)], AGORA, DUAS, calado);
  assert.deepEqual(q.map((x) => x.cidade), ["Uberlândia"]);
});

test("Z2: a mesma cidade gravada com e sem acento dá UM quadro (agrupado por chaveCidade)", () => {
  const q = quadrosPublicosDePreco([linha("Uberlândia", "estudio", 150, PASSADO), linha("Uberlandia", "q1_2", 250, PASSADO), linha("UBERLANDIA", "q3_mais", 350, PASSADO)], AGORA, grafiaConhecida, calado);
  assert.equal(q.length, 1);
  assert.equal(q[0].chave, "uberlandia");
  assert.deepEqual(q[0].linhas.map((l) => l.porte), ["estudio", "q1_2", "q3_mais"]);
});

test("Z2: dois quadros por ordem alfabética da grafia, com a cidade que vem depois semeada primeiro", () => {
  const q = quadrosPublicosDePreco([linha("Uberlandia", "estudio", 150, PASSADO), linha("Araguari", "estudio", 140, PASSADO)], AGORA, DUAS, calado);
  assert.deepEqual(q.map((x) => x.cidade), ["Araguari", "Uberlândia"]);
});

test("Z4 + Y1: a cidade fora do mapa (semeada primeiro) não tem quadro, só ela deixa a linha de diagnóstico, e Uberlândia aparece", () => {
  const avisos: string[] = [];
  const q = quadrosPublicosDePreco([linha("Cidade Errada", "estudio", 111, PASSADO), linha("Uberlandia", "q1_2", 250, PASSADO)], AGORA, grafiaConhecida, (n) => avisos.push(n));
  assert.deepEqual(q.map((x) => x.cidade), ["Uberlândia"]);
  assert.deepEqual(avisos, ["Cidade Errada"]);
});

test("Z4: só a cidade fora do mapa → nenhum quadro, uma linha de diagnóstico", () => {
  const avisos: string[] = [];
  assert.deepEqual(quadrosPublicosDePreco([linha("Cidade Errada", "estudio", 111, PASSADO)], AGORA, grafiaConhecida, (n) => avisos.push(n)), []);
  assert.deepEqual(avisos, ["Cidade Errada"]);
});

test("tabela vazia → nenhum quadro, nenhum aviso", () => {
  const avisos: string[] = [];
  assert.deepEqual(quadrosPublicosDePreco([], AGORA, grafiaConhecida, (n) => avisos.push(n)), []);
  assert.deepEqual(avisos, []);
});
