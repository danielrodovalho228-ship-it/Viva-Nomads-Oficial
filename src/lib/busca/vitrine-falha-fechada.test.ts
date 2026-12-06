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
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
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
  assert.match(corpo, /if \(!admin\) \{[^}]*return null;/, "sem cliente de serviço → null");
  assert.match(corpo, /if \(error \|\| !data\) \{[^}]*return null;/, "erro da leitura → null");
  assert.match(corpo, /catch \(e\) \{[^}]*return null;/, "exceção → null");
  assert.ok((corpo.match(/console\.error\("\[vitrine\]/g) ?? []).length >= 3, "as três falhas ficam no log");
});

test("F5 — a conta de teste logada (E571) usa a mesma regra: na falha, todo anúncio com dono sai marcado deTeste", () => {
  const corpo = corpoDe("comAnunciosDeTesteMarcados");
  assert.match(corpo, /donoEhDeTeste\(r\.owner_id, contasTeste\)/);
  assert.doesNotMatch(corpo, /contasTeste\.has\(/);
});

/* ORDEM-DUET-2064 §1 (cura F6 + F7 da Pista 3): os fugitivos P3 (o chamador da vitrine troca a falha por lista vazia),
   P3b (o chamador da conta de teste faz o mesmo) e P4 (o erro de chave inválida vira lista vazia antes do ramo de erro)
   passavam pelo F1–F5. */
const RAIZ = new URL("../../", import.meta.url).pathname; // src/
function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === "node_modules" ? [] : arquivos(p);
    return /\.(ts|tsx|mjs)$/.test(n) && !/\.test\.(ts|tsx|mjs)$/.test(n) ? [p] : [];
  });
}

test("F6 — lista fechada: só as duas chamadas de hoje a donosDeTeste, e nenhuma troca a falha por lista vazia", () => {
  const chamadas = arquivos(RAIZ).flatMap((f) =>
    readFileSync(f, "utf8").split("\n").flatMap((linha, i) =>
      /\bdonosDeTeste\s*\(/.test(linha) && !/async function donosDeTeste\(/.test(linha) ? [`${f.slice(RAIZ.length)}:${linha.trim()}`] : [],
    ),
  );
  assert.deepEqual(chamadas.map((c) => c.replace(/^[^:]+:/, "")), [
    "await donosDeTeste(semMarca),",
    "const contasTeste = await donosDeTeste(linhas);",
  ], `chamadas achadas: ${JSON.stringify(chamadas)}`);
  assert.ok(chamadas.every((c) => c.startsWith("lib/data/properties.ts:")), "as duas moram em properties.ts");
  // P3: o resultado vai direto, sem ?? / || / fallback, ao filtro que falha fechado.
  const vitrine = corpoDe("semAnunciosDeTesteNaVitrine");
  assert.match(vitrine, /semAnunciosDeContaTeste\(\s*semMarca\.map\(\(r\) => \(\{ \.\.\.r, ownerId: r\.owner_id \?\? null \}\)\),\s*await donosDeTeste\(semMarca\),\s*\);/);
  // P3b: contasTeste só é lida por donoEhDeTeste — nada a reescreve nem a troca por vazio.
  const conta = corpoDe("comAnunciosDeTesteMarcados");
  assert.deepEqual(conta.match(/contasTeste/g), ["contasTeste", "contasTeste"], "declarada e lida uma vez");
  assert.match(conta, /donoEhDeTeste\(r\.owner_id, contasTeste\)/);
  for (const corpo of [vitrine, conta]) assert.doesNotMatch(corpo, /new Set|\?\?\s*\[|\|\|\s*new|\?\?\s*new/);
});

test("F7 — os retornos de donosDeTeste são exatamente os de hoje: vazio só sem donos; null nos três ramos de falha", () => {
  const corpo = corpoDe("donosDeTeste");
  const retornos = [...corpo.matchAll(/\breturn\b[^;]*;/g)].map((m) => m[0].replace(/\s+/g, " "));
  assert.deepEqual(retornos, [
    "return new Set();", // sem donos
    "return null;", // sem cliente de serviço
    "return null;", // erro da leitura (inclui a chave inválida)
    "return new Set((data as { id: string }[]).map((r) => r.id));", // leitura certa
    "return null;", // exceção
  ]);
  // P4: nenhum ramo olha a mensagem do erro antes do ramo de erro (a chave inválida é erro como qualquer outro).
  assert.doesNotMatch(corpo, /Invalid API key|error\??\.(message|code|status)\s*[=!]==|\.includes\(|\.test\(error/);
  const iErro = corpo.indexOf("if (error || !data) {");
  const iSelect = corpo.indexOf('.eq("is_teste", true);');
  assert.ok(iSelect > 0 && iErro > iSelect, "o ramo de erro vem logo a seguir à leitura");
  assert.equal(corpo.slice(iSelect, iErro).replace(/\s+/g, ""), '.eq("is_teste",true);', "nada entre a leitura e o ramo de erro");
});
