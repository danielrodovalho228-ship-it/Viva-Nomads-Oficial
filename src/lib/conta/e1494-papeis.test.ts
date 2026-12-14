/*
  E1494 (14/12) — Conta › "Como você usa a Viva": dois papéis, ativos ao mesmo tempo, sem troca de modo.
  Sai o terceiro cartão "Quero ser parceiro", sai a linha "Parceiro" do resumo e sai a linguagem de troca ("Usar este",
  "Em uso", "O papel em uso decide…", "use outro papel"). O interruptor "Quero morar" segue só a intenção, sem trava.
  Na visão geral da Conta sai o atalho do parceiro.
  Roda: node --test --experimental-strip-types src/lib/conta/e1494-papeis.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import * as papeis from "./tela-papeis.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));

test("PA-1: dois cartões (morar e anunciar); sem cartão nem botão de parceiro", () => {
  const t = ler("components/account/tela-papeis.tsx");
  const ids = [...t.matchAll(/<CartaoPapel id="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids, ["morar", "anunciar"]);
  assert.doesNotMatch(t, /parceir/i);
  for (const k of ["TEXTO_QUERO_PARCEIRO", "BOTAO_QUERO_PARCEIRO", "BOTAO_PARCEIRO_ATIVO"]) assert.equal(k in papeis, false, k);
});

test("PA-2: o resumo não lista o parceiro e não fala em trocar de papel", () => {
  const s = ler("components/account/seus-papeis.tsx");
  assert.match(s, /\.filter\(\(p\) => p\.papel !== "parceiro"\)/);
  assert.doesNotMatch(s, /Usar este|Em uso|papel em uso|useTrocaPapel|usar-papel-|papel-em-uso-/);
  assert.match(s, /Os dois papéis ficam ativos ao mesmo tempo/);
});

test("PA-3: 'Quero morar' segue só a intenção, sem trava nem frase de troca", () => {
  const t = ler("components/account/tela-papeis.tsx");
  assert.match(t, /const morar = intencao\.includes\("morar"\);/);
  assert.doesNotMatch(t, /morarTravado|papel-morar-em-uso|usePapelEmUso|disabled=\{/);
  assert.equal("TEXTO_MORAR_EM_USO" in papeis, false);
  assert.equal("estadoQueroMorar" in papeis, false);
});

test("PA-4: a visão geral da Conta não tem o atalho do parceiro", () => {
  const m = ler("components/account/conta-menu.tsx");
  assert.match(m, /atalhosDaConta\(casca\.itens\)\s*\.filter\(\(i\) => i\.id !== "parceiro"\)/);
  assert.doesNotMatch(m, /painel de parceiro/);
});
