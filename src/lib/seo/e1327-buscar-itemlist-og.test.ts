/*
  E1327 (auditoria SEO de 04/12; especificação do coordenador, pacote 2, itens 2 e 4) — a /buscar.
  (a) O ItemList declarava 0 itens numa página que mostra 15 (só exemplos). Passa a listar os anúncios REAIS que a página
      mostra, na ordem de relevância da vitrine (a mesma função do cliente), com posição e endereço; exemplos fora; só
      exemplos → NÃO há ItemList.
  (b) O og:url herdava o da raiz (a página inicial). Passa a ser o endereço da /buscar.
  A descrição "pré-lançamento" (E1297 c) NÃO é defeito — descartada pelo coordenador; não se toca.
  Roda: node --test src/lib/seo/e1327-buscar-itemlist-og.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { listaDaBusca } from "./estruturados.ts";
import { comparaRelevancia } from "../busca/ordem-estavel.ts";

const SITE = "https://vivanomads.com.br";
const ehExemplo = (id: string) => id.startsWith("ube-");
const imovel = (id: string, fotos: number, precoJusto = false) => ({ id, title: `Imóvel ${id}`, photos: Array.from({ length: fotos }, (_, i) => `f${i}.webp`), precoJusto });

const pagina = readFileSync(new URL("../../app/(public)/buscar/page.tsx", import.meta.url), "utf8");
const metadata = pagina.slice(pagina.indexOf("export const metadata"), pagina.indexOf("\n};", pagina.indexOf("export const metadata")));

test("(a) só anúncios de exemplo: NÃO há ItemList", () => {
  assert.equal(listaDaBusca(SITE, [imovel("ube-001", 12), imovel("ube-002", 8)], ehExemplo), null);
  assert.equal(listaDaBusca(SITE, [], ehExemplo), null);
});

test("(a) com anúncios reais: ItemList só com eles, com posição e endereço, na ordem de relevância da vitrine", () => {
  const reais = [imovel("bbbbbbbb-0000-4000-8000-000000000002", 4), imovel("aaaaaaaa-0000-4000-8000-000000000001", 12, true), imovel("cccccccc-0000-4000-8000-000000000003", 12)];
  const lista = listaDaBusca(SITE, [imovel("ube-001", 20, true), ...reais], ehExemplo);
  assert.ok(lista);
  assert.equal(lista["@type"], "ItemList");
  assert.equal(lista.numberOfItems, 3);
  const esperado = [...reais].sort(comparaRelevancia);
  assert.deepEqual(
    lista.itemListElement.map((i) => [i["@type"], i.position, i.url, i.name]),
    esperado.map((p, k) => ["ListItem", k + 1, `${SITE}/imoveis/${p.id}`, p.title]),
  );
  assert.doesNotMatch(JSON.stringify(lista), /ube-001/);
});

test("(a) a página só emite o JSON-LD quando há lista (sem bloco vazio), sem anúncio de teste", () => {
  assert.match(pagina, /const lista = listaDaBusca\(SITE_URL, properties\.filter\(\(p\) => !p\.deTeste\), \(id\) => isExemplo\(id\)\);/);
  assert.match(pagina, /\{lista && <JsonLd dados=\{lista\} \/>\}/);
  assert.doesNotMatch(pagina, /listaImoveis\(/);
});

test("(b) o og:url da /buscar é o endereço da /buscar (com a imagem da casa, porque o openGraph do segmento substitui o da raiz)", () => {
  const og = metadata.slice(metadata.indexOf("openGraph:"));
  assert.match(metadata, /openGraph: \{/);
  assert.match(og, /url: "\/buscar",/);
  assert.match(og, /images: \[\{ url: "\/opengraph-image", width: 1200, height: 630, alt: [^}]{5,} \}\]/);
  // A descrição de pré-lançamento (E1297 c) segue igual.
  assert.match(metadata, /description: descricaoBuscar\(PRE_LANCAMENTO\),/);
});
