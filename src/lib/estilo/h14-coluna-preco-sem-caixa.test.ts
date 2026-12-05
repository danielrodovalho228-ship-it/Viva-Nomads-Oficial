/* Roda: node --test src/lib/estilo/h14-coluna-preco-sem-caixa.test.ts
  H14 + metade do H4 (ORDEM-DUET-1971) — a coluna do preço da página do anúncio tinha caixa dentro de caixa: o cartão do preço
  (PainelPrecoFixo, a caixa) com o bloco "Fora do total mensal", a explicação do anúncio de exemplo e o aviso antigolpe amarelo
  cada um na sua caixa. Agora são secções do mesmo cartão. A caixa fica só onde há aviso que tem de saltar à vista: o aviso do
  exemplo no topo (E724). O aviso antigolpe segue aviso (ícone e texto âmbar), sem caixa; nas Mensagens segue em caixa.
  Critério do H15: caixa só para ação ou aviso. Nenhum texto muda.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(p, "utf8");
const CARTAO = ler("src/components/property/price-card.tsx");
const FICHA = ler("src/app/(public)/imoveis/[id]/property-detail.tsx");
const AVISO = ler("src/components/seguranca/aviso-antigolpe.tsx");
const MENSAGENS = ler("src/app/(dashboard)/dashboard/mensagens/messages-client.tsx");

/** As classes de caixa: raio, fundo (que não é transparente) ou borda à volta (borda só em cima é traço de secção). */
const CAIXA = /\b(?:rounded(?:-(?:sm|md|lg|xl|2xl|3xl))?|bg-(?!transparent\b)[a-z0-9-/[\]#]+|border(?:-(?:[2-8]|line|amber-\d+|sage-\d+))?|ring(?:-\d)?|shadow(?:-\w+)?)\b/;

/** O atributo className da tag que abre em `i`. */
function classesDaTag(fonte: string, i: number): string {
  const ini = fonte.lastIndexOf("<", i);
  const fim = fonte.indexOf(">", i);
  const tag = fonte.slice(ini, fim);
  const m = tag.match(/className=(?:"([^"]*)"|\{`([^`]*)`\})/);
  return m ? (m[1] ?? m[2]) : "";
}
const classesDoTestid = (fonte: string, testid: string) => {
  const i = fonte.indexOf(`data-testid="${testid}"`);
  assert.ok(i > 0, `${testid} existe`);
  return classesDaTag(fonte, i);
};

test("C1 'Fora do total mensal' é uma secção aberta do cartão: traço em cima, sem raio nem fundo, o título igual", () => {
  const c = classesDoTestid(CARTAO, "taxas-itemizadas");
  assert.doesNotMatch(c.replace(/\bborder-t\b|\bborder-line\b/g, ""), CAIXA, `sem caixa: "${c}"`);
  assert.match(c, /\bborder-t\b/, "a secção abre com um traço, como o total por mês");
  // Asserção alterada (ORDEM-DUET-1976, a metade do H4): a etiqueta perde o `uppercase`; antes a regex pinava
  // `text-xs font-semibold uppercase text-muted`. As palavras são as mesmas.
  assert.match(CARTAO, /data-testid="taxas-itemizadas"[^>]*>\s*<li className="text-xs font-semibold text-muted">Fora do total mensal<\/li>/);
});

test("C2 a explicação do anúncio de exemplo é texto e botão, sem caixa; o texto e o 'Ver imóveis reais' ficam", () => {
  const c = classesDoTestid(FICHA, "exemplo-sem-acoes");
  assert.doesNotMatch(c, CAIXA, `sem caixa: "${c}"`);
  const i = FICHA.indexOf('data-testid="exemplo-sem-acoes"');
  const bloco = FICHA.slice(i, FICHA.indexOf("</div>", i));
  assert.match(bloco, /Este anúncio é de exemplo, para você ver como a Viva funciona\./);
  assert.match(bloco, /data-testid="exemplo-ver-reais"/);
});

test("C3 o aviso antigolpe da coluna do preço é aberto (ícone + texto âmbar, sem caixa); o texto e a ligação ficam", () => {
  assert.match(FICHA, /<AvisoAntigolpe variante="aberta" \/>/);
  const i = AVISO.indexOf('variante === "aberta"');
  assert.ok(i > 0, "a variante aberta existe");
  const ramo = AVISO.slice(i, AVISO.indexOf("</p>", i));
  const c = classesDaTag(ramo, ramo.indexOf('data-testid="aviso-antigolpe"'));
  assert.doesNotMatch(c, CAIXA, `sem caixa: "${c}"`);
  assert.match(c, /\btext-amber-900\b/, "segue com a cor de aviso");
  assert.match(ramo, /<ShieldAlert /);
  assert.match(ramo, /\{AVISO_ANTIGOLPE_TEXTO\}/);
  assert.match(ramo, /href="\/seguranca"/);
});

test("C4 o que fica em caixa: o cartão do preço, o aviso do exemplo no topo e o aviso antigolpe nas Mensagens", () => {
  assert.match(ler("src/components/property/painel-preco-fixo.tsx"), /rounded-xl border border-line bg-white/);
  assert.match(classesDoTestid(CARTAO, "cartao-exemplo-aviso"), /rounded-lg bg-sage-100/);
  assert.match(MENSAGENS, /<AvisoAntigolpe className="mb-3" \/>/, "nas Mensagens segue a variante com caixa (a predefinida)");
  const caixa = AVISO.slice(AVISO.lastIndexOf("return ("));
  assert.match(caixa, /rounded-xl border border-amber-200 bg-amber-50/);
});

test("C5 (H4, ORDEM-DUET-1976) a etiqueta 'Fora do total mensal' em caixa normal: nada de caixa alta na secção", () => {
  const i = CARTAO.indexOf('data-testid="taxas-itemizadas"');
  const secao = CARTAO.slice(i, CARTAO.indexOf("</ul>", i));
  assert.doesNotMatch(secao, /\b(?:uppercase|tracking-(?:wide|wider|widest))\b/, "sem caixa alta nem espaçamento de etiqueta gritada");
  assert.doesNotMatch(secao, /FORA DO TOTAL/, "o texto não vem escrito em maiúsculas");
  assert.match(secao, />Fora do total mensal</, "as mesmas palavras");
});
