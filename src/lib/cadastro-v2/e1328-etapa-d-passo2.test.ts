/*
  E1328, etapa D — Passo 2 (Fotos): as regras puras da grelha do protótipo no assistente real.
  - A ordem: arrastar move; a capa é a 1ª; uma foto sinalizada "não é do imóvel" (sem confirmação) nunca vai para a capa (E133).
  - O contador é o do protótipo ("N de 8 mínimas") e conta as fotos já concluídas no envio (E259).
  - O erro do envio é a frase do protótipo, com o motivo real ("1 foto não subiu: …").
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { erroDoEnvio, moverFoto, removerDaLista, textoContador, usarComoCapa } from "./fotos.ts";

const sinalizada: { naoImovel: boolean; motivo: "pessoa"; confirmadaEm: string | null } = { naoImovel: true, motivo: "pessoa", confirmadaEm: null };
const f = (id: string, conteudo: typeof sinalizada | null = null) => ({ id, conteudo });

test("moverFoto: move de uma posição para outra; fora dos limites ou para o mesmo lugar devolve a mesma lista", () => {
  const l = [f("a"), f("b"), f("c")];
  assert.deepEqual(moverFoto(l, 2, 0).map((x) => x.id), ["c", "a", "b"]);
  assert.deepEqual(moverFoto(l, 0, 2).map((x) => x.id), ["b", "c", "a"]);
  assert.equal(moverFoto(l, 1, 1), l);
  assert.equal(moverFoto(l, -1, 0), l);
  assert.equal(moverFoto(l, 0, 3), l);
});

test("moverFoto (E133): não põe uma foto sinalizada sem confirmação na capa", () => {
  const l = [f("a"), f("b", sinalizada)];
  assert.equal(moverFoto(l, 1, 0), l);
  const confirmada = { ...sinalizada, confirmadaEm: "2026-12-06T00:00:00Z" };
  assert.deepEqual(moverFoto([f("a"), f("b", confirmada)], 1, 0).map((x) => x.id), ["b", "a"]);
});

test("usarComoCapa: leva a foto para a 1ª posição; a sinalizada não vai", () => {
  const l = [f("a"), f("b"), f("c", sinalizada)];
  assert.deepEqual(usarComoCapa(l, "b").map((x) => x.id), ["b", "a", "c"]);
  assert.equal(usarComoCapa(l, "c"), l);
  assert.equal(usarComoCapa(l, "zz"), l);
});

test("removerDaLista: tira a foto; se a capa nova ficar sinalizada, a 1ª boa vai para a frente (comPrincipalBoa)", () => {
  assert.deepEqual(removerDaLista([f("a"), f("b"), f("c")], "b").map((x) => x.id), ["a", "c"]);
  assert.deepEqual(removerDaLista([f("a"), f("b", sinalizada), f("c")], "a").map((x) => x.id), ["c", "b"]);
});

test("textoContador: a frase do protótipo, com as fotos já concluídas no envio", () => {
  assert.equal(textoContador(0, 0), "0 de 8 mínimas");
  assert.equal(textoContador(5, 0), "5 de 8 mínimas");
  assert.equal(textoContador(5, 2), "7 de 8 mínimas");
  assert.equal(textoContador(12, 0), "12 de 8 mínimas");
});

test("erroDoEnvio: o motivo real na forma do protótipo; sem motivo, nada", () => {
  assert.equal(erroDoEnvio(null), null);
  assert.equal(erroDoEnvio(""), null);
  assert.equal(erroDoEnvio("Cada foto deve ter no máximo 8 MB."), "1 foto não subiu: cada foto deve ter no máximo 8 MB.");
  assert.equal(erroDoEnvio("Limite de 40 fotos: as que passaram disso não foram enviadas."), "Limite de 40 fotos: as que passaram disso não foram enviadas.");
});

test("o título do Passo 2 no assistente real é a pergunta do protótipo aprovado (uma fonte só para o h1)", async () => {
  const { TELAS_ASSISTENTE } = await import("../anuncio/assistente-telas.ts");
  const { PERGUNTA } = await import("../prototipos/cadastro/textos.ts");
  // Asserção alterada (E1436 fatia 1, 11/12): as fotos são o Passo 3 e o título é o do mockup e1436.
  assert.equal(TELAS_ASSISTENTE[2].rotulo, "Fotos");
  assert.equal(TELAS_ASSISTENTE[2].titulo, "As fotos do imóvel");
  assert.equal(PERGUNTA[2], "Fotos do imóvel", "o protótipo v2 fica com a sua pergunta");
});
