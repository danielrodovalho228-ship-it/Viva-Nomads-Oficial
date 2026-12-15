/*
  E1471 F6+, tela 21 do mockup (Respostas rápidas): "A mensagem do seu anúncio vem primeiro" também na lista da
  ferramenta, não só na conversa. Um item "Do seu anúncio" por casa com mensagem para quem vai pedir (a mesma regra da
  conversa: sem contato no texto), com "1 toque" e o caminho para editar no anúncio. Falha de leitura: um aviso, nunca
  o silêncio de "não tem".
  Roda: node --test src/lib/ferramentas/f6-tela21-do-anuncio.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mensagensDosAnuncios, DO_SEU_ANUNCIO, SEM_LEITURA_ANUNCIO } from "./respostas-tela.ts";

const TELA = readFileSync(new URL("../../app/(dashboard)/dashboard/respostas-rapidas/respostas-tela.tsx", import.meta.url), "utf8");
const PAGINA = readFileSync(new URL("../../app/(dashboard)/dashboard/respostas-rapidas/page.tsx", import.meta.url), "utf8");
const ACOES = readFileSync(new URL("../data/respostas-actions.ts", import.meta.url), "utf8");

test("A1: uma casa com mensagem → 'Do seu anúncio', com o texto e o link de editar", () => {
  const r = mensagensDosAnuncios([
    { id: "p1", titulo: "Casa Tibery", mensagem: "  A casa fica a 600 m da escola.  " },
    { id: "p2", titulo: "Apto Centro", mensagem: "" },
    { id: "p3", titulo: "Casa Lago", mensagem: null },
  ]);
  assert.deepEqual(r, [{ propertyId: "p1", titulo: DO_SEU_ANUNCIO, texto: "A casa fica a 600 m da escola.", href: "/dashboard/imoveis/p1/editar" }]);
  assert.equal(DO_SEU_ANUNCIO, "Do seu anúncio");
});

test("A2: duas casas com mensagem → o nome da casa ao lado; texto com contato fica fora, como na conversa", () => {
  const r = mensagensDosAnuncios([
    { id: "p1", titulo: "Casa Tibery", mensagem: "Escritório fechado." },
    { id: "p2", titulo: "Apto Centro", mensagem: "Perto do metrô." },
    { id: "p3", titulo: "Casa Lago", mensagem: "Me chame no 34 99999-0000" },
  ]);
  assert.deepEqual(r.map((x) => x.titulo), ["Do seu anúncio · Casa Tibery", "Do seu anúncio · Apto Centro"]);
});

test("A3: a página lê as mensagens sem lançar, e a tela põe-nas no topo da lista, antes das salvas", () => {
  assert.match(ACOES, /export async function mensagensDosMeusAnuncios\(\)/);
  assert.match(ACOES, /select\("id, title, mensagem_para_pedido"\)\.eq\("owner_id", s\.userId\)/);
  const leitura = ACOES.slice(ACOES.indexOf("export async function mensagensDosMeusAnuncios"));
  assert.match(leitura, /if \(error\) return null;/, "falha de leitura não vira lista vazia");
  assert.match(PAGINA, /<RespostasTela inicial=\{respostas\} doAnuncio=\{doAnuncio\} \/>/);
  const lista = TELA.slice(TELA.indexOf('aria-label="Respostas salvas"'));
  assert.ok(lista.indexOf('data-testid="resposta-do-anuncio"') > 0);
  assert.ok(lista.indexOf('data-testid="resposta-do-anuncio"') < lista.indexOf('data-testid="resposta-item"'));
  assert.match(TELA, /data-testid="resposta-do-anuncio-indisponivel">\s*\{SEM_LEITURA_ANUNCIO\}/);
  assert.equal(SEM_LEITURA_ANUNCIO, "Não conseguimos ler a mensagem do seu anúncio agora. As respostas salvas seguem abaixo.");
});
