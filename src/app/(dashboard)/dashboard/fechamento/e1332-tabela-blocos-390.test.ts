/* Roda: node --test "src/app/(dashboard)/dashboard/fechamento/e1332-tabela-blocos-390.test.ts"
  E1332 (ORDEM-DUET-1888) — a tabela de blocos da caução no Fechamento cortava a coluna "Desembolso" a 390 px: a tabela
  tinha largura mínima de 380 px dentro de um cartão com ~290 px úteis, e a última coluna ficava escondida atrás da
  rolagem lateral (medido no laboratório: caixa 290, tabela 380, Desembolso 90 px fora). Correção VISUAL: a tabela cabe
  na largura do cartão — sem largura mínima, valores sem quebra no meio, a percentagem da caução na linha de baixo.
  Nenhum valor, coluna ou conta muda.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../../../../lib/fonte-sem-comentarios.ts";

const FONTE = fonteSemComentarios(readFileSync(join(process.cwd(), "src/app/(dashboard)/dashboard/fechamento/closing-flow.tsx"), "utf8"));
/** O trecho da tabela de blocos (do <table> ao </table> que contém as linhas garantia-bloco-N). */
function tabela(): string {
  const i = FONTE.indexOf("garantia-bloco-");
  assert.ok(i > 0, "a tabela de blocos existe");
  const ini = FONTE.lastIndexOf("<table", i);
  const fim = FONTE.indexOf("</table>", i);
  return FONTE.slice(FONTE.lastIndexOf("<div", ini), fim + 8);
}

test("T1 a tabela não tem largura mínima nem largura fixa: cabe no cartão a 390 px", () => {
  const t = tabela();
  assert.match(t, /<table className="[^"]*\bw-full\b[^"]*"/, "ocupa a largura do cartão");
  assert.doesNotMatch(t, /\bmin-w-|\bw-\[\d|style=\{\{[^}]*(minWidth|width)/, "nenhuma largura mínima ou fixa na tabela");
});

test("T2 os valores em reais não quebram no meio (o R$ fica junto do número)", () => {
  const t = tabela();
  const celulasComValor = [...t.matchAll(/<td className="([^"]*)"[^>]*>\s*\{formatBRL\(/g)].map((m) => m[1]);
  assert.ok(celulasComValor.length >= 6, `células com valor: ${celulasComValor.length}`);
  for (const c of celulasComValor) assert.match(c, /\bwhitespace-nowrap\b/, `célula "${c}" sem quebra`);
  assert.match(t, /<td className="[^"]*\bwhitespace-nowrap\b[^"]*">\s*\{formatBRL\(b\.caucao\)\}/, "a caução também");
});

test("T3 a percentagem da caução vai para a linha de baixo: a coluna Caução fica estreita", () => {
  const t = tabela();
  assert.match(t, /\{formatBRL\(b\.caucao\)\}\s*<span className="[^"]*\bblock\b[^"]*\btext-muted\b[^"]*">\(\{percentualCaucao\(b\.caucao, b\.valor\)\}\)<\/span>/);
});

test("T4 as quatro colunas e as contas continuam as mesmas", () => {
  const t = tabela();
  assert.deepEqual([...t.matchAll(/<th[^>]*>([^<]+)<\/th>/g)].map((m) => m[1]), ["Bloco", "Aluguel", "Caução", "Desembolso"]);
  for (const v of ["formatBRL(b.valor)", "formatBRL(b.caucao)", "formatBRL(b.desembolso)", "formatBRL(VALOR_ESTADIA)", "formatBRL(CAUCAO_50)", "formatBRL(VALOR_ESTADIA + CAUCAO_50)"]) assert.ok(t.includes(v), v);
  assert.ok(t.includes("data-testid={`garantia-bloco-${b.numero}`}"));
});

/** E1334 (ORDEM-DUET-1899): a linha do cadeado, logo abaixo da tabela, no mesmo cartão. */
function linhaDoCadeado(): string {
  const i = FONTE.indexOf("<strong>conta poupança</strong>");
  assert.ok(i > 0, "a linha do cadeado existe");
  const ini = FONTE.lastIndexOf("<p", i);
  return FONTE.slice(ini, FONTE.indexOf("</p>", i) + 4);
}

test("T5 (E1334) a linha do cadeado é um parágrafo normal em largura cheia: não é flex, o texto não vira colunas", () => {
  const l = linhaDoCadeado();
  const p = /^<p className="([^"]*)"/.exec(l);
  assert.ok(p, "o parágrafo tem classe de texto simples");
  assert.doesNotMatch(p![1], /\b(flex|inline-flex|grid|columns-)/, "o parágrafo não é flex nem grelha: cada <strong> não vira coluna");
  assert.match(l, /<Lock className="[^"]*\binline\b[^"]*"/, "o cadeado corre com o texto, na primeira linha");
  // E1322 (4366, ORDEM-DUET-1866): o fechamento já não oferece o parcelado — a frase da "instituição emissora" saiu.
  for (const t of ["conta poupança", "nunca recebe nem retém o valor", "caução comprovada"]) assert.ok(l.includes(t), t);
  assert.ok(!l.includes("instituição emissora"), "sem o ramo do parcelado");
});
