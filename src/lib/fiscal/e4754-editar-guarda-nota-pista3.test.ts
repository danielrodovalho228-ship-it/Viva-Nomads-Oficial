/*
  Pista 3, mordida do #4754 (14/12/2026). A cerca D do PR promete "o dado fica, sem zerar na edição", mas só olha o
  cadastro (novo/page.tsx). A rota viva /dashboard/imoveis/[id]/editar grava pelo buildInput do editar-client, e o
  servidor escreve issues_invoice: input.issuesInvoice ?? false — tirar a linha "issuesInvoice: property.issuesInvoice"
  (mutante S4) zerava o dado em cada edição e nenhum teste caía. Agora que o interruptor sai, ninguém na tela volta a
  pôr o valor: a edição tem de o devolver tal como veio.
  Roda: node --test src/lib/fiscal/e4754-editar-guarda-nota-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8"));

test("editar: o buildInput devolve o issuesInvoice guardado (a edição não zera a nota)", () => {
  const s = ler("src/app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx");
  const i = s.indexOf("function buildInput(");
  assert.ok(i > 0, "o buildInput existe");
  const corpo = s.slice(i, s.indexOf("\n  }\n", i));
  assert.match(corpo, /\bissuesInvoice: property\.issuesInvoice,/);
  assert.match(s, /updateProperty\(property\.id, buildInput\(/, "é o buildInput que vai ao servidor");
});

test("o servidor só escreve o que vem (sem o campo, false) — por isso a tela tem de o mandar", () => {
  const a = ler("src/lib/data/actions.ts");
  assert.equal(a.match(/issues_invoice: input\.issuesInvoice \?\? false,/g)?.length, 2);
});

// Mutante S9: um interruptor "Este imóvel emite NF do valor mensal" passava no N1, que só procura "nota fiscal".
test("passo do preço: nem 'NF' abreviado volta (o aluguel tem recibo, não nota)", () => {
  const s = ler("src/app/(dashboard)/dashboard/imoveis/novo/etapa-preco.tsx");
  assert.doesNotMatch(s, /\bNF\b|\bNFS-?e\b|nota\s+fiscal/i);
});
