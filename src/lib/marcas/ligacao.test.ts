import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Ordem 8302024d: as marcas só valem se estiverem ligadas nos pontos certos.
const src = (p: string) => readFileSync(p, "utf8");

test("o cartão de imóvel mostra a marca do usuário", () => {
  assert.match(src("src/components/property-card.tsx"), /<MarcaImovel propertyId=\{property\.id\}/);
});

test("contato (dúvida, visita, candidatura) grava 'contatou' no servidor, depois de checar login", () => {
  const a = src("src/lib/data/actions.ts");
  const i = a.indexOf('gravarMarca(supabase, user.id, propertyId, "contatado_em")');
  assert.ok(i > a.indexOf("export async function requestLead"), "gravarMarca dentro de requestLead");
  assert.ok(i > a.indexOf("Não autenticado", a.indexOf("export async function requestLead")) || i > a.indexOf("needsAuth: true"));
});

test("a página do imóvel marca 'Visto' e pré-preenche a data da última busca", () => {
  // Asserção alterada (fatia 2 da página nova do anúncio, 17/12): o pedido saiu da property-detail.tsx para a peça partilhada
  // components/property/pedido-no-anuncio.tsx, tal e qual; a trava lê as duas.
  const d = (src("src/app/(public)/imoveis/[id]/property-detail.tsx") + "\n" + src("src/components/property/pedido-no-anuncio.tsx"));
  assert.match(d, /marcarVisto\(property\.id\)/);
  assert.match(d, /ultimaBuscaParaPedido\(/);
});

test("ações validam id e exigem login; marcas nunca vão para anúncio de exemplo", () => {
  const a = src("src/lib/marcas/actions.ts");
  assert.match(a, /idValido\(imovelId\)/);
  assert.match(a, /isExemplo\(imovelId\)/);
  assert.match(a, /auth\.getUser\(\)/);
  assert.match(a, /\.eq\("user_id", user\.id\)/);
});

test("pedido novo lê a última busca (nº de pessoas) e o último motivo, e guarda o motivo ao publicar", () => {
  const d = src("src/app/(public)/pedidos/novo/page.tsx");
  assert.match(d, /ultimaBuscaParaPedido\(/);
  // Asserção alterada (E1454 fatia 3, 12/12) — adenda: o último motivo já não pré-preenche (não vem marcado de outro pedido).
  assert.doesNotMatch(d, /ultimoMotivoParaPedido\(/);
  // Asserção alterada (E1418 F1, refresh contra a main, 17/12): até 3 motivos; guarda-se o primeiro (o mais importante), quando há.
  assert.match(d, /if \(escolha\.motivos\[0\]\) window\.localStorage\.setItem\(CHAVE_ULTIMO_MOTIVO, escolha\.motivos\[0\]\)/);
  assert.match(src("src/app/(public)/buscar/search-client.tsx"), /pessoas: adults \+ children/);
});
