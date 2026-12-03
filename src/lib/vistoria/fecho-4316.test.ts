/*
  Fecho da Pista 3 (PR 4316, E1291) — duas fugas da mordida sobre b94e43ff9:
   • Q10 a fronteira do "hoje" no ponto partilhado (precoVigente, regras.ts): uma linha com vigente_desde EXATAMENTE
     igual a agora já está em vigor (`<=`, não `<`). Nenhuma trava a segurava; vale para o quadro público também.
   • Q23 o título de cada quadro vem da cidade do próprio quadro: com o mapa de nomes só com Uberlândia, um título fixo
     em "Uberlândia" passava todas as travas (equivalente hoje, errado no dia em que o mapa tiver uma 2.ª cidade).
  (Q13, a leitura cortada a 1 linha, fecha-se no banco falso do render, que passa a respeitar o limite.)
  Roda: node --test src/lib/vistoria/fecho-4316.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { precoVigente, type LinhaPreco, type Porte } from "./regras.ts";
import { quadrosPublicosDePreco } from "./vitrine-avaliadores.ts";
import { grafiaConhecida } from "../cidades.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const AGORA = new Date("2026-12-03T12:00:00.000Z");
const linha = (porte: Porte, valor: number, vigenteDesde: string): LinhaPreco =>
  ({ cidade: "Uberlandia", porte, valor, incluiTexto: null, vigenteDesde, retornoDias: null, retornoPercentual: null }) as LinhaPreco;

test("Q10: vigente_desde == agora já está em vigor (precoVigente), e um milissegundo depois ainda não", () => {
  const exata = linha("estudio", 160, AGORA.toISOString());
  assert.equal(precoVigente([exata], "Uberlândia", "estudio", AGORA)?.valor, 160);
  const depois = linha("estudio", 170, new Date(AGORA.getTime() + 1).toISOString());
  assert.equal(precoVigente([depois], "Uberlândia", "estudio", AGORA), null);
});

test("Q10: no quadro público, a linha que entra em vigor agora ganha à antiga", () => {
  const q = quadrosPublicosDePreco([linha("q1_2", 250, "2026-01-01T00:00:00Z"), linha("q1_2", 265, AGORA.toISOString())], AGORA, grafiaConhecida, () => {});
  assert.deepEqual(q.map((x) => x.linhas.map((l) => l.valor)), [[265]]);
});

test("Q23: o título de cada quadro é o da cidade do quadro (nunca uma cidade escrita na página)", () => {
  const f = fonteSemComentarios(readFileSync("src/app/(public)/parceiros/avaliadores/page.tsx", "utf8"));
  assert.match(f, /\{tituloValoresDeReferencia\(q\.cidade\)\}/);
  assert.doesNotMatch(f, /tituloValoresDeReferencia\(\s*["'`]/);
  assert.doesNotMatch(f, /Valores de referência em/, "o texto do título só em tituloValoresDeReferencia");
});
