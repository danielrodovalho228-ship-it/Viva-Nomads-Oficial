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
import { decisaoMaisUrgente, ordenarDecisoes, type Decisao } from "./decisoes.ts";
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
