/*
  E537 — em Conta › Papéis, o interruptor "Quero morar" aparecia DESLIGADO num papel ATIVO: o resumo "Como você usa a
  Viva" dizia Morador "Em uso" (e "Quero anunciar" ligado). Causa: o interruptor lia só a intenção declarada
  (profiles.intencao); contas como inquilino2@ e qa-muse-2@ têm o papel de morador em uso com intenção ["anunciar"].
  Correção: "Quero morar" fica LIGADO quando a intenção tem "morar" OU o papel de morador está em uso (a mesma regra do
  "Em uso", agora num hook único). Em uso, o interruptor fica travado ligado, com a frase de como trocar de papel.
  Roda: node --test src/lib/conta/e537-quero-morar-papel.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

// Asserção alterada (E1494, 14/12): os dois papéis ficam ativos ao mesmo tempo — sem "Em uso" no resumo, a contradição
// do E537 (resumo "Em uso" × interruptor desligado) deixa de existir. O interruptor segue a intenção, sem trava.
test("E537 sem contradição: o interruptor segue a intenção e o resumo não diz 'Em uso'", () => {
  const tela = fonteSemComentarios(ler("components/account/tela-papeis.tsx"));
  assert.match(tela, /const morar = intencao\.includes\("morar"\);/);
  assert.match(tela, /<CartaoPapel id="morar" foto=\{PHOTOS\.papeis\.morar\} ativo=\{morar\}>/);
  assert.match(tela, /<Switch checked=\{morar\} onChange/);
  assert.doesNotMatch(tela, /papel-morar-em-uso/);
  const seus = fonteSemComentarios(ler("components/account/seus-papeis.tsx"));
  assert.doesNotMatch(seus, /Em uso|usePapelEmUso/);
});

test("o hook único do papel em uso segue igual para o resto do produto", () => {
  const hook = ler("components/account/use-papel-em-uso.ts");
  assert.match(hook, /parceiroAtivo && aprovado \? "parceiro" : papelDoModo\(mode === "owner" \? "owner" : "tenant"\)/);
  assert.match(hook, /if \(admin\) return null;/);
});
