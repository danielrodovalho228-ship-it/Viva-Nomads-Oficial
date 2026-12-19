/*
  E1391 (lote 2, D12) — na caixa de mensagens do morador, o chip "Como proprietário" com zero conversas não aparece.
  Roda: node --test src/lib/e1391-d12-chip-proprietario.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as filtros from "./mensagens-filtros.ts";
import type { Filtro } from "./mensagens-filtros.ts";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";

type Visiveis = (modo: "tenant" | "owner", contagem: Record<Filtro, number>, ativo: Filtro | "adiadas") => { id: Filtro }[];
const filtrosVisiveis = (filtros as unknown as { filtrosVisiveis?: Visiveis }).filtrosVisiveis;
const contagem = (proprietario: number, inquilino: number): Record<Filtro, number> => ({ todas: proprietario + inquilino, proprietario, inquilino, parceiros: 0, suporte: 0 });
const ids = (l: { id: Filtro }[]) => l.map((f) => f.id);

test("D12: existe a regra dos chips visíveis", () => {
  assert.equal(typeof filtrosVisiveis, "function");
});

// Asserção alterada (Mensagens fatia 1, resposta 5 do §82, 19/12): os chips são "Todas" · "Como morador" · "Como
// proprietário" (mais "Como avaliador" só para quem tem esse papel; aqui a conta não o tem) e "Falar com a Viva" saiu.
// A regra D12 é a mesma e com a mesma força: a lista inteira por igualdade, com e sem o chip do proprietário.
test("D12: no modo morador, 'Como proprietário' com zero conversas some (os outros chips ficam)", () => {
  assert.deepEqual(ids(filtrosVisiveis!("tenant", contagem(0, 2), "todas")), ["todas", "inquilino"]);
});

test("D12: com conversa de proprietário, no modo proprietário ou com o chip escolhido, nada muda", () => {
  const todos = ["todas", "inquilino", "proprietario"];
  assert.deepEqual(ids(filtrosVisiveis!("tenant", contagem(1, 2), "todas")), todos);
  assert.deepEqual(ids(filtrosVisiveis!("owner", contagem(0, 0), "todas")), todos);
  assert.deepEqual(ids(filtrosVisiveis!("tenant", contagem(0, 2), "proprietario")), todos);
});

test("D12: a caixa de mensagens desenha os chips por filtrosVisiveis", () => {
  const fonte = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/mensagens/messages-client.tsx", "utf8"));
  assert.match(fonte, /filtrosVisiveis\(/);
  assert.doesNotMatch(fonte, /\{FILTROS\.map\(/);
});
