/*
  E1397 — a cidade na entrada da busca (puro). Roda: node --test src/lib/busca/e1397-cidades-da-busca.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { localDaBusca, rotuloDaCidade, sugestoesDeCidade } from "./cidades-da-busca.ts";

test("a sugestão é a cidade com a UF, sem acento nem maiúscula a exigir; bairro não vira sugestão", () => {
  for (const q of ["u", "Ub", "uber", "UBERLANDIA", "Uberlândia, M"]) assert.deepEqual(sugestoesDeCidade(q), ["Uberlândia, MG"], q);
  for (const q of ["", "  ", "Centro", "Santa Mônica", "São Paulo"]) assert.deepEqual(sugestoesDeCidade(q), [], q);
});

test("o rótulo da barra leva a UF; a /buscar recebe o nome", () => {
  assert.equal(rotuloDaCidade("Uberlândia"), "Uberlândia, MG");
  assert.equal(rotuloDaCidade("uberlandia"), "Uberlândia, MG");
  assert.equal(rotuloDaCidade("Uberlândia, MG"), "Uberlândia, MG");
  assert.equal(rotuloDaCidade("Centro"), "Centro");
  assert.equal(rotuloDaCidade("  "), null);
  assert.equal(localDaBusca("Uberlândia, MG"), "Uberlândia");
  assert.equal(localDaBusca(" Centro "), "Centro");
});

// E1397 (achado no lab, 11/12): a barra mora na faixa fixa da /buscar (sticky, z-30), que cria o seu próprio empilhamento;
// a folha "Buscar" aberta dali ficava por baixo da barra de abas do celular (z-40), que tapava o "Limpar". A folha sai da
// faixa por um portal para o <body>, como os outros flutuantes da casa.
test("a folha Buscar abre num portal no <body>, fora da faixa fixa da /buscar", async () => {
  const { readFileSync } = await import("node:fs");
  const barra = readFileSync(new URL("../../components/busca/barra-pilulas.tsx", import.meta.url), "utf8");
  assert.match(barra, /import \{ createPortal \} from "react-dom";/);
  assert.match(barra, /aberto &&\s*createPortal\(\s*<FolhaBusca\b[\s\S]*?\/>,\s*document\.body,?\s*\)/);
});

// Mordida da Pista 3 (#4527): a regra diz "começa (ou contém)"; sem um caso do meio da palavra, trocar `includes` por
// `startsWith` passava. Quem digita o fim do nome ("landia") também vê a cidade.
test("a sugestão aparece também para um pedaço do meio do nome", () => {
  for (const q of ["landia", "lândia", "dia, mg"]) assert.deepEqual(sugestoesDeCidade(q), ["Uberlândia, MG"], q);
});
