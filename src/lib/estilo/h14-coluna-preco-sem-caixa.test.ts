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
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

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

/* ── ORDEM-DUET-1981, delta do 4404 (fugitivos Z4, Z5, Z10, Z14, Z16, Z20) ────────────────────────────────────────────────
  Causa comum: C1, C2, C3 e C5 liam a classe de UMA etiqueta. A caixa (ou a caixa alta) podia vir de um antepassado ou de
  um filho: caixa alta herdada, versaletes, caixa à volta da lista, caixa verde dentro do exemplo, bloco âmbar à volta do
  aviso, caixa dentro da variante aberta. As travas abaixo andam pelos ANTEPASSADOS (até ao cartão do preço, exclusive) e
  pelos FILHOS de cada peça, em todas as fontes por onde a peça passa (a ficha, o cartão, o componente do aviso).
*/
type El = { nome: string; txt: string; ini: number; fim: number };

/** A etiqueta que abre em `ini`, até ao `>` que a fecha (fora de aspas e de chaves). */
function etiquetaEm(f: string, ini: number, nome: string): string {
  let prof = 0;
  let aspa: string | null = null;
  let k = ini + nome.length + 1;
  for (; k < f.length; k++) {
    const c = f[k];
    if (aspa) {
      if (c === aspa && f[k - 1] !== "\\") aspa = null;
    } else if (c === '"' || c === "'" || c === "`") aspa = c;
    else if (c === "{") prof++;
    else if (c === "}") prof--;
    else if (c === ">" && prof === 0) break;
  }
  return f.slice(ini, k + 1);
}

/** Todos os elementos JSX da fonte (sem comentários), de qualquer tipo, com o seu alcance [ini, fim). */
function elementos(fonte: string): El[] {
  const out: El[] = [];
  const pilha: El[] = [];
  for (const m of fonte.matchAll(/<(\/?)([A-Za-z][\w.]*)(?=[\s/>])/g)) {
    const ini = m.index!;
    if (m[1]) {
      const j = pilha.map((e) => e.nome).lastIndexOf(m[2]);
      if (j >= 0) for (const e of pilha.splice(j)) out.push({ ...e, fim: ini });
      continue;
    }
    const txt = etiquetaEm(fonte, ini, m[2]);
    if (txt.endsWith("/>")) out.push({ nome: m[2], txt, ini, fim: ini + txt.length });
    else pilha.push({ nome: m[2], txt, ini, fim: -1 });
  }
  return out;
}

/** As palavras do className (texto, template ou expressão: todas as strings lá dentro). */
function palavrasDaClasse(txt: string): string[] {
  const i = txt.search(/\sclassName=/);
  if (i < 0) return [];
  let k = txt.indexOf("=", i) + 1;
  let fim: number;
  if (txt[k] === '"') fim = txt.indexOf('"', k + 1) + 1;
  else {
    let prof = 0;
    for (fim = k; fim < txt.length; fim++) {
      if (txt[fim] === "{") prof++;
      else if (txt[fim] === "}" && --prof === 0) break;
    }
  }
  const cl = txt.slice(k, fim + 1);
  return [...cl.matchAll(/"([^"]*)"|'([^']*)'|`([^`]*)`/g)].flatMap((m) => (m[1] ?? m[2] ?? m[3]).replace(/\$\{[^}]*\}/g, " ").split(/\s+/)).filter(Boolean);
}

/** Palavra que faz caixa: raio, fundo, borda nos quatro lados, anel, contorno ou sombra (com ou sem prefixo: hover:, md:…).
    A cor sozinha (`border-line`, `border-amber-200`) e o traço de secção (`border-t`, `border-b`) não são caixa. */
const PALAVRA_CAIXA = /^(?:[\w-]+:)*(?:rounded(?:-(?:none|sm|md|lg|xl|2xl|3xl|full))?|bg-(?!transparent$|none$).+|border|border-[2-8]|ring|ring-\d|ring-inset|shadow|shadow-(?:sm|md|lg|xl|2xl|inner)|outline|outline-(?:\d|solid|dashed|dotted|double))$/;
/** Palavra que grita: caixa alta, versaletes, espaçamento de etiqueta. */
const PALAVRA_GRITO = /^(?:[\w-]+:)*(?:uppercase|tracking-(?:wide|wider|widest)|small-caps|\[font-variant[^\]]*\]|\[text-transform:uppercase\])$/;

const caixasEm = (els: El[]) => els.flatMap((e) => palavrasDaClasse(e.txt).filter((w) => PALAVRA_CAIXA.test(w)).map((w) => `<${e.nome}> ${w}`));
const gritosEm = (els: El[]) => els.flatMap((e) => palavrasDaClasse(e.txt).filter((w) => PALAVRA_GRITO.test(w)).map((w) => `<${e.nome}> ${w}`));

/** A peça que abre no texto `marca` (ou o ponto onde ela está), os seus antepassados (do mais perto ao mais longe, até `paragem`, exclusive) e os filhos. */
function peca(fonte: string, marca: string, paragem = "PainelPrecoFixo") {
  const f = fonteSemComentarios(fonte);
  const els = elementos(f);
  const i = f.indexOf(marca);
  assert.ok(i >= 0, `${marca} existe`);
  // A marca é uma etiqueta, ou um ponto do texto (ex.: `{actions}`): então só contam os antepassados.
  const el = els.find((e) => e.ini <= i && i < e.ini + e.txt.length) ?? { nome: "#ponto", txt: "", ini: i, fim: i };
  const antepassados: El[] = [];
  for (const a of els.filter((e) => e.ini < el.ini && e.fim > el.ini).sort((x, y) => y.ini - x.ini)) {
    if (a.nome === paragem) break;
    antepassados.push(a);
  }
  const filhos = els.filter((e) => e.ini > el.ini && e.ini < el.fim);
  return { el, antepassados, filhos, fonte: f };
}

const FONTE_CARTAO = ler("src/components/property/price-card.tsx");
const FONTE_FICHA = ler("src/app/(public)/imoveis/[id]/property-detail.tsx");
const FONTE_AVISO = ler("src/components/seguranca/aviso-antigolpe.tsx");
const FONTE_PAINEL = ler("src/components/property/painel-preco-fixo.tsx");

test("C1b 'Fora do total mensal': nenhuma caixa à volta da lista (antepassados até ao cartão) nem dentro dela (filhos)", () => {
  const p = peca(FONTE_CARTAO, 'data-testid="taxas-itemizadas"');
  assert.deepEqual(caixasEm(p.antepassados), [], "caixa à volta da lista");
  assert.deepEqual(caixasEm([p.el, ...p.filhos]), [], "caixa na lista ou dentro dela");
});

test("C5b a etiqueta não grita por herança: nem caixa alta nem versaletes nos antepassados, no cartão nem nos filhos", () => {
  const p = peca(FONTE_CARTAO, 'data-testid="taxas-itemizadas"');
  assert.deepEqual(gritosEm([...p.antepassados, p.el, ...p.filhos]), [], "na secção e à volta dela");
  const painel = peca(FONTE_PAINEL, 'id="cartao-preco"', "");
  assert.deepEqual(gritosEm([...painel.antepassados, painel.el]), [], "o cartão do preço não passa caixa alta aos filhos");
  // O sítio do cartão onde as ações entram (o exemplo e o aviso) também não herda caixa alta.
  const acoes = peca(FONTE_CARTAO, "{actions}");
  assert.deepEqual(gritosEm(acoes.antepassados), [], "à volta das ações");
});

test("C2b a explicação do exemplo: nenhuma caixa dentro (filhos), à volta na ficha nem à volta das ações no cartão", () => {
  const p = peca(FONTE_FICHA, 'data-testid="exemplo-sem-acoes"');
  assert.deepEqual(caixasEm(p.filhos), [], "caixa dentro da explicação");
  assert.deepEqual(caixasEm(p.antepassados), [], "caixa à volta da explicação, na ficha");
  assert.deepEqual(caixasEm(peca(FONTE_CARTAO, "{actions}").antepassados), [], "caixa à volta das ações, no cartão");
});

test("C3b o aviso antigolpe aberto: nenhuma caixa dentro da variante, nem passada por className, nem à volta na ficha", () => {
  const f = fonteSemComentarios(FONTE_AVISO);
  const i = f.indexOf('variante === "aberta"');
  const ramo = f.slice(i, f.indexOf("return (", f.indexOf("return (", i) + 1));
  const p = peca(ramo, 'data-testid="aviso-antigolpe"', "");
  assert.deepEqual(caixasEm([p.el, ...p.filhos]), [], "caixa na variante aberta ou dentro dela");
  const uso = peca(FONTE_FICHA, '<AvisoAntigolpe variante="aberta"');
  assert.deepEqual(caixasEm([uso.el]), [], "caixa passada por className ao aviso aberto");
  assert.deepEqual(caixasEm(uso.antepassados), [], "bloco à volta do aviso, na ficha");
  assert.deepEqual(caixasEm(peca(FONTE_CARTAO, "{actions}").antepassados), [], "bloco à volta das ações, no cartão");
});
