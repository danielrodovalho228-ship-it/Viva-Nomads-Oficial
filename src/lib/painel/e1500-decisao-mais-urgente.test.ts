/*
  E1500 (classe C, revisão do Phoenix pelo coordenador, 15/12) — no Início, a decisão mais urgente primeiro e destacada,
  com o prazo quando houver. Lida da MESMA fonte das decisões (a lista já ordenada por ordenarDecisoes), sem segunda
  lista e sem reordenar à parte: antes, a faixa do proprietário (alertaDoTopo) voltava a ordenar com regra própria
  (peso "atrasada" e prazo comparado como TEXTO) e podia escolher uma decisão que não era a primeira da lista.
  Roda: node --test --experimental-strip-types src/lib/painel/e1500-decisao-mais-urgente.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { bordaDaLinhaDecisao, decisaoMaisUrgente, destaquesDaLista, ordenarDecisoes, type Decisao } from "./decisoes.ts";
import { alertaDoTopo, blocoPrincipalDono } from "./inicio-dono.ts";
import { cartaoDaDecisao } from "./inicio-morador.ts";

const RAIZ = join(import.meta.dirname, "../../..");
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8"));
const dec = (id: string, extra: Partial<Decisao> = {}): Decisao => ({ id, tipo: "proposta", texto: `Decisão ${id}`, href: `/x/${id}`, prazo: null, prazoTexto: null, atrasada: false, ...extra });

// Duas datas em formatos diferentes: "2026-12-20" (meia-noite UTC) vence ANTES de "2026-12-19T23:00:00-03:00" (02:00 UTC do dia 20).
const misto = ordenarDecisoes([
  dec("tarde", { prazo: "2026-12-19T23:00:00-03:00", prazoTexto: "responder até 19/12, 23h" }),
  dec("cedo", { tipo: "contrato", prazo: "2026-12-20", prazoTexto: "vence em 20/12" }),
  dec("sem-prazo", { tipo: "candidatura" }),
]);

test("DU-1: a mais urgente é a PRIMEIRA da lista já ordenada (nenhuma regra nova)", () => {
  assert.equal(decisaoMaisUrgente([]), null);
  assert.deepEqual(misto.map((d) => d.id), ["cedo", "tarde", "sem-prazo"], "a ordem da fonte: o prazo pelo instante");
  assert.equal(decisaoMaisUrgente(misto)?.id, "cedo");
});

test("DU-2: a faixa do proprietário mostra a mesma decisão que abre a lista (sem reordenar à parte)", () => {
  assert.equal(alertaDoTopo(misto)?.id, misto[0].id);
  assert.equal(alertaDoTopo([]), null);
  const b = blocoPrincipalDono({ rascunho: null, decisoes: misto, temAnuncio: true, fotoAnuncio: null });
  assert.equal(b.tipo, "decisao");
  assert.equal(b.botao.href, misto[0].href, "o bloco 'Próximo passo' leva à mesma decisão da faixa");
});

test("DU-3: o cartão do morador e a faixa do proprietário escolhem pela MESMA função", () => {
  assert.equal(cartaoDaDecisao(misto)?.primeira.id, misto[0].id);
  const dono = ler("src/lib/painel/inicio-dono.ts");
  const corpo = dono.slice(dono.indexOf("export function alertaDoTopo"), dono.indexOf("export function blocoPrincipalDono"));
  assert.match(corpo, /decisaoMaisUrgente\(/);
  assert.doesNotMatch(corpo, /\.sort\(|localeCompare|atrasada/, "nenhuma ordenação própria na faixa");
  assert.match(ler("src/lib/painel/inicio-morador.ts"), /decisaoMaisUrgente\(/);
});

test("DU-4: na tela, a primeira linha da lista vem destacada, com o prazo quando houver", () => {
  const c = ler("src/app/(dashboard)/dashboard/visao-geral-client.tsx");
  const lista = c.slice(c.indexOf("function ListaDecisoes"), c.indexOf("function CartaoDecisao"));
  assert.match(lista, /destacarPrimeira/);
  assert.match(lista, /data-urgente=\{urgente \? "1" : undefined\}/);
  assert.match(lista, /data-testid="decisao-prazo"/, "o prazo continua na linha destacada");
  // A lista corrida e o cartão do morador destacam a primeira; o resto recolhido não.
  assert.match(c, /<ListaDecisoes decisoes=\{decisoes\} destacarPrimeira \/>/);
  assert.match(c, /<ListaDecisoes decisoes=\{\[c\.primeira\]\} destacarPrimeira \/>/);
  assert.match(c, /<ListaDecisoes decisoes=\{c\.resto\} \/>/);
  // Sem segunda lista: a tela não monta outra coleção de decisões ordenada por conta própria.
  assert.doesNotMatch(c, /ordenarDecisoes\(|\.sort\(/);
});

// Pista 4, DU-1 (15/12): o destaque que se VÊ tem de estar travado — só a primeira, e só ela; a borda é o sinal.
test("DU-5: só a primeira linha é destacada, e só com destacarPrimeira (lista corrida e cartão)", () => {
  const tres = [dec("a"), dec("b"), dec("c")];
  assert.deepEqual(destaquesDaLista(tres, true), [true, false, false], "nunca todas, nunca a última");
  assert.deepEqual(destaquesDaLista(tres, false), [false, false, false], "o resto recolhido não destaca nada");
  assert.deepEqual(destaquesDaLista([dec("so")], true), [true]);
  assert.deepEqual(destaquesDaLista([], true), []);
  assert.deepEqual(destaquesDaLista(misto, true).indexOf(true), misto.indexOf(decisaoMaisUrgente(misto)!), "a destacada é a mais urgente da fonte");
});

test("DU-6: a borda é o sinal — forest no prazo, red-700 atrasada, sage-200 no resto; o hover não apaga o destaque", () => {
  const noPrazo = bordaDaLinhaDecisao(true, false).split(/\s+/);
  const atrasada = bordaDaLinhaDecisao(true, true).split(/\s+/);
  const comum = bordaDaLinhaDecisao(false, false).split(/\s+/);
  assert.ok(noPrazo.includes("border-forest") && !noPrazo.includes("border-red-700"));
  assert.ok(atrasada.includes("border-red-700") && !atrasada.includes("border-forest"));
  assert.ok(comum.includes("border-sage-200"));
  assert.deepEqual(bordaDaLinhaDecisao(false, true), bordaDaLinhaDecisao(false, false), "fora do destaque, a atrasada não muda a borda");
  // DU-2 da Pista 4: hover:border-sage vencia o destaque (rgb 28,107,58 → 46,125,91 com o ponteiro por cima).
  for (const c of [...noPrazo, ...atrasada]) assert.ok(!c.startsWith("hover:"), `o destaque não tem hover que troque a borda (${c})`);
  assert.ok(comum.includes("hover:border-sage"), "as linhas sem destaque mantêm o hover");
});

test("DU-7: a tela lê os destaques e a borda dessas funções (nada de classe de borda solta na lista)", () => {
  const c = ler("src/app/(dashboard)/dashboard/visao-geral-client.tsx");
  const lista = c.slice(c.indexOf("function ListaDecisoes"), c.indexOf("function CartaoDecisao"));
  assert.match(lista, /const destaques = destaquesDaLista\(decisoes, destacarPrimeira\);/);
  assert.match(lista, /const urgente = destaques\[i\];/);
  assert.match(lista, /bordaDaLinhaDecisao\(urgente, d\.atrasada\)/);
  assert.doesNotMatch(lista, /hover:border|border-forest|border-red-700|border-sage-200/, "a borda vem só de bordaDaLinhaDecisao");
});
