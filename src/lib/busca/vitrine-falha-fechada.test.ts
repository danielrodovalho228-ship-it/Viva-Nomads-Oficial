/* Roda: node --test src/lib/busca/vitrine-falha-fechada.test.ts
   Regressão de 05/12/2026 (ORDEM-DUET-2024): das 20h09 às 01h36 (Brasília) a /buscar mostrou 2 anúncios de teste e
   nenhum exemplo. Causa: a chave de serviço da Supabase recriada na Vercel estava inválida ("Invalid API key"), e o
   primeiro deploy depois disso (o do #4400) passou a usá-la. A leitura das contas de teste (profiles.is_teste) falhou e
   a vitrine tratou a falha como "nenhuma conta de teste": os anúncios de teste sem a marca no título entraram como
   imóveis reais, e a regra do Prompt 30 (com imóvel real, os exemplos saem) tirou os 15 exemplos.
   Correção: quando não dá para saber quem é conta de teste, a vitrine falha FECHADA — anúncio com dono fica de fora
   (os exemplos voltam) e a falha fica registada no log. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { donoEhDeTeste, semAnunciosDeContaTeste, semAnunciosDeTeste } from "../data/anuncio-teste.ts";
import { baseDaBusca, contarNaBase } from "./exemplos-e-pedido.ts";

type Linha = { id: string; title: string; ownerId: string | null };
const ehEx = (p: { id: string }) => p.id.startsWith("ube-");
const exemplos: Linha[] = Array.from({ length: 15 }, (_, i) => ({ id: `ube-${String(i + 1).padStart(3, "0")}`, title: `Exemplo ${i}`, ownerId: null }));
const daNoite: Linha[] = [
  { id: "qa-1", title: "TESTE QA - Casa mobiliada 2 quartos no Centro", ownerId: "dono-teste" },
  { id: "qa-2", title: "Apto mobiliado 2 quartos – Santa Mônica · RETESTE", ownerId: "dono-teste" },
];
const fonte = readFileSync(new URL("../data/properties.ts", import.meta.url), "utf8");
const corpoDe = (nome: string) => {
  const i = fonte.indexOf(`async function ${nome}(`);
  assert.ok(i >= 0, `${nome} existe`);
  const fim = fonte.indexOf("\n}\n", i);
  return fonte.slice(i, fim);
};

test("F1 — a noite de 05/12: leitura das contas de teste falhou → os 15 exemplos ficam e nenhum anúncio de teste aparece", () => {
  const lista = [...semAnunciosDeContaTeste(semAnunciosDeTeste(daNoite), null), ...exemplos];
  const base = baseDaBusca(lista, ehEx);
  assert.equal(contarNaBase(base, () => true), 15);
  assert.ok(!base.some((p) => p.id.startsWith("qa-")), "nenhum anúncio de teste ao visitante");
});

test("F2 — falha na leitura (null): fica só o que não tem dono; leitura certa e vazia (Set vazio): nada sai", () => {
  const real: Linha = { id: "real-1", title: "Apartamento no Centro", ownerId: "dono-real" };
  assert.deepEqual(semAnunciosDeContaTeste([real, ...daNoite, exemplos[0]], null).map((p) => p.id), ["ube-001"]);
  assert.deepEqual(semAnunciosDeContaTeste([real, exemplos[0]], new Set()).map((p) => p.id), ["real-1", "ube-001"]);
});

test("F3 — donoEhDeTeste: null trata todo dono como teste; sem dono nunca é teste", () => {
  assert.equal(donoEhDeTeste("dono-real", null), true);
  assert.equal(donoEhDeTeste(null, null), false);
  assert.equal(donoEhDeTeste("dono-real", new Set(["dono-teste"])), false);
  assert.equal(donoEhDeTeste("dono-teste", new Set(["dono-teste"])), true);
});

test("F4 — donosDeTeste devolve null em toda falha (sem cliente, erro, exceção) e regista no log", () => {
  const corpo = corpoDe("donosDeTeste");
  assert.match(corpo, /Promise<Set<string> \| null>/);
  // Só a lista sem donos devolve o conjunto vazio; nenhum caminho de falha.
  assert.equal((corpo.match(/return new Set\(\)/g) ?? []).length, 1, "só o caso sem donos");
  assert.match(corpo, /if \(donos\.length === 0\) return new Set\(\);/);
  assert.match(corpo, /if \(!admin\) \{[^}]*return null;/s, "sem cliente de serviço → null");
  assert.match(corpo, /if \(error \|\| !data\) \{[^}]*return null;/s, "erro da leitura → null");
  assert.match(corpo, /catch \(e\) \{[^}]*return null;/s, "exceção → null");
  assert.ok((corpo.match(/console\.error\("\[vitrine\]/g) ?? []).length >= 3, "as três falhas ficam no log");
});

test("F5 — a conta de teste logada (E571) usa a mesma regra: na falha, todo anúncio com dono sai marcado deTeste", () => {
  const corpo = corpoDe("comAnunciosDeTesteMarcados");
  assert.match(corpo, /donoEhDeTeste\(r\.owner_id, contasTeste\)/);
  assert.doesNotMatch(corpo, /contasTeste\.has\(/);
});
