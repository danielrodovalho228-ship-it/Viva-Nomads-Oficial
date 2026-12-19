/*
  Pista 3 — mordida do A1 (copiar anúncio). Fecha os sobreviventes da mordida e as duas cercas que deixavam passar o
  que é da casa de lá: a declaração de sublocação autorizada e o ponto da chácara no mapa.
  Roda: node --test src/lib/anuncio/a1-copiar-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(p, "utf8");

test("P3-K1: chave vazia do padrão mínimo não entra na marca", async () => {
  const { marcaDaCopia } = await import("./copiar-anuncio.ts");
  assert.deepEqual(marcaDaCopia({ id: "a", title: "T" }, ["", "cama"]).copiaDe.padraoMinimo, ["cama"]);
});

test("P3-K7: marca com título que não é texto é marca estragada (não derruba a publicação)", async () => {
  const { copiaDoRascunho } = await import("./copiar-anuncio.ts");
  assert.equal(copiaDoRascunho({ copiaDe: { id: "a", titulo: 7 } }), null);
});

test("P3-D1: a declaração de sublocação autorizada é da casa de lá — a cópia nasce sem ela", async () => {
  const { semCercasDaCopia } = await import("./copiar-anuncio.ts");
  const c = semCercasDaCopia({ subleaseAuthorized: true, ownershipType: "sublease" });
  assert.equal(c.subleaseAuthorized, false);
});

test("P3-D2: o ponto da chácara no mapa (e a distância calculada dele) é da casa de lá; acesso e internet vêm", async () => {
  const { semCercasDaCopia } = await import("./copiar-anuncio.ts");
  const origem = { detalhesAnuncio: { chacara: { acesso: "asfalto", internet: "fibra", pontoMarcado: true, distanciaCidadeKm: 12 }, outro: 1 } };
  const c = semCercasDaCopia(origem);
  assert.deepEqual(c.detalhesAnuncio, { chacara: { acesso: "asfalto", internet: "fibra" }, outro: 1 });
  assert.equal(origem.detalhesAnuncio.chacara.pontoMarcado, true, "a origem não é mexida");
  assert.equal((semCercasDaCopia({ neighborhood: "x" }) as { detalhesAnuncio?: unknown }).detalhesAnuncio, undefined, "sem detalhes, nada se inventa");
});

test("P3-S: a ação do servidor confere o id e leva só o padrão CONFIRMADO no original", () => {
  const a = ler("src/lib/data/actions.ts");
  const f = a.slice(a.indexOf("export async function copiarAnuncio("), a.indexOf("// ── fim A1"));
  assert.match(f, /if \(!UUID_RE\.test\(origemId\)\) return \{ ok: false, erro: "Anúncio inválido\." \};/);
  assert.match(f, /conf\.itens\.filter\(\(i\) => i\.confirmado\)\.map\(\(i\) => i\.chave\)/);
});

test("P3-P: o editor zera a operação, grava a cópia e confirma o padrão uma vez, só o que ficou marcado", () => {
  const pg = ler("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  const bloco = pg.slice(pg.indexOf("if (copia && origemDaCopia) {"), pg.indexOf("// E660: sem ficha no rascunho"));
  assert.match(bloco, /setOwnershipType\(null\);/);
  assert.match(bloco, /editouRef\.current = true;/);
  assert.match(pg, /conf\.alterar\(\[\.\.\.new Set\(\[\.\.\.conforto, \.\.\.escolhidos\]\)\]\);\s*setCopiaDe\(\(c\) => \(c \? \{ \.\.\.c, padraoMinimo: \[\] \} : c\)\);/);
  const av = ler("src/components/anuncio/copia-avisos.tsx");
  assert.match(av, /const vindos = padraoAConfirmar\(p\.copia, p\.confirmados, CHAVES\);/);
  assert.match(av, /const escolhidos = vindos\.filter\(\(k\) => !desmarcados\.includes\(k\)\);/);
});

test("P3-C: o cartão só oferece a cópia fora do rascunho e solta o botão quando a cópia falha", () => {
  const card = ler("src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx");
  assert.match(card, /\{p\.status !== "draft" && \(\s*<Button[^>]*onClick=\{\(\) => copiar\(p\.id\)\}/);
  const f = card.slice(card.indexOf("async function copiar("), card.indexOf("const [avisoExcluido"));
  assert.match(f, /return;\s*\}\s*setCopiando\(null\);\s*setErroNoCartao/);
});
