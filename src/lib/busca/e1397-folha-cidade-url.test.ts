/*
  E1397 (cura do Gerente, 11/12; t453 vermelha) — a folha "Buscar" acompanha a cidade que chega pela URL depois de abrir,
  enquanto a pessoa não tiver escrito nada no campo; se já escreveu, a cidade da URL não escreve por cima.
  Roda: node --experimental-strip-types --test src/lib/busca/e1397-folha-cidade-url.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { cidadeQuandoUrlMuda } from "./cidade-da-folha.ts";

test("folha aberta vazia, sem a pessoa mexer: a cidade da URL que chega depois entra no campo (com a UF)", () => {
  assert.equal(cidadeQuandoUrlMuda({ atual: "", mexeu: false, urlNova: "Uberlândia" }), "Uberlândia, MG");
});

test("a pessoa já escreveu no campo: a cidade da URL que chega depois NÃO escreve por cima", () => {
  assert.equal(cidadeQuandoUrlMuda({ atual: "Belo", mexeu: true, urlNova: "Uberlândia" }), "Belo");
  // Nem quando a pessoa apagou tudo de propósito.
  assert.equal(cidadeQuandoUrlMuda({ atual: "", mexeu: true, urlNova: "Uberlândia" }), "");
});

test("a URL que perde a cidade, sem a pessoa mexer, esvazia o campo (o campo segue a URL)", () => {
  assert.equal(cidadeQuandoUrlMuda({ atual: "Uberlândia, MG", mexeu: false, urlNova: "" }), "");
});

test("a folha usa a regra: acompanha inicial.local e marca 'mexeu' quando a pessoa escreve ou escolhe", () => {
  const src = readFileSync(new URL("../../components/busca/folha-busca.tsx", import.meta.url), "utf8");
  assert.match(src, /cidadeQuandoUrlMuda\(/, "a folha chama a regra quando a cidade da URL muda");
  assert.match(src, /inicial\.local/, "a folha lê a cidade da URL a cada render");
  const campo = src.match(/<CampoCidade[\s\S]*?\/>/)?.[0] ?? "";
  assert.match(campo, /onChange=\{escrever\}/, "escrever no campo marca que a pessoa mexeu");
  assert.match(campo, /onEscolher=\{escrever\}/, "escolher a sugestão também conta como mexer");
  assert.match(src, /const escrever = \(v: string\) => \{\s*setMexeu\(true\);\s*setCidade\(v\);/);
});
