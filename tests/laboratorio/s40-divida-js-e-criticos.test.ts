import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DIVIDA_JS, JS_KB_POR_ROTA, catracaJs } from "../e2e/fixtures/orcamento-desempenho.ts";

/**
 * §40 (coordenador, 18/12), a parte da Pista 3:
 *   (2) o /dashboard entra na t9609 como a ÚNICA dívida de JS, com catraca: teto de 605 KB, o portão só falha acima
 *       disso; o teto desce quando a cura entrar; a dívida sai quando o /dashboard voltar abaixo dos 540 KB. As outras
 *       rotas não têm dívida: falham à primeira violação.
 *   (2) a t9609 entra nos fluxos críticos; (3) a t9611 também, obrigatória.
 * As regras são puras (tests/e2e/fixtures/orcamento-desempenho.ts); o spec mede no navegador e chama a catraca.
 */

const ORC = { "/": 500, "/dashboard": 540 } as const;
const DIV = { "/dashboard": { teto: 605, dono: "X", item: "Y" } };

test("catraca do JS: rota com dívida passa até ao teto e estoura acima dele", () => {
  assert.deepEqual(catracaJs({ "/dashboard": 605 }, ORC, DIV), { estouros: [], sairDaDivida: [] });
  assert.deepEqual(catracaJs({ "/dashboard": 541 }, ORC, DIV), { estouros: [], sairDaDivida: [] });
  const r = catracaJs({ "/dashboard": 606 }, ORC, DIV);
  assert.equal(r.estouros.length, 1);
  assert.match(r.estouros[0], /^\/dashboard: 606 KB > teto da dívida 605 KB \(orçamento 540 KB\)/);
  assert.deepEqual(r.sairDaDivida, []);
});

test("catraca do JS: a rota com dívida que volta ao orçamento obriga a tirar a dívida da lista", () => {
  const r = catracaJs({ "/dashboard": 540 }, ORC, DIV);
  assert.deepEqual(r.estouros, []);
  assert.equal(r.sairDaDivida.length, 1);
  assert.match(r.sairDaDivida[0], /^\/dashboard: 540 KB cabe no orçamento de 540 KB: a dívida sai da lista/);
});

test("catraca do JS: rota sem dívida falha à primeira violação; rota sem orçamento é acusada", () => {
  assert.deepEqual(catracaJs({ "/": 500 }, ORC, DIV).estouros, []);
  const r = catracaJs({ "/": 501, "/nova": 10 }, ORC, DIV);
  assert.equal(r.estouros.length, 2);
  assert.match(r.estouros[0], /^\/: 501 KB > 500 KB/);
  assert.match(r.estouros[1], /^\/nova: sem orçamento \(medido 10 KB\)/);
  // A dívida de uma rota não empresta folga a outra.
  assert.equal(catracaJs({ "/": 600 }, ORC, DIV).estouros.length, 1);
});

test("§40: só o /dashboard pode ter dívida de JS, com teto de 605 KB no máximo, acima do orçamento de 540", () => {
  for (const [rota, d] of Object.entries(DIVIDA_JS)) {
    assert.equal(rota, "/dashboard", "nenhuma outra rota tem dívida de JS (§40)");
    // Catraca: o teto só desce. Subir acima de 605 obriga a mudar esta trava (decisão do coordenador).
    assert.ok(d.teto <= 605, `teto ${d.teto} acima do decidido no §40`);
    assert.ok(d.teto > JS_KB_POR_ROTA[rota], "um teto que já cabe no orçamento não é dívida");
    assert.ok(d.dono.trim().length > 0 && d.item.trim().length > 0, "a dívida tem dono e item nomeados");
  }
  assert.equal(JS_KB_POR_ROTA["/dashboard"], 540, "o orçamento do /dashboard não se mexe por causa da dívida");
});

test("§40: a dívida do /dashboard já saiu — a main d831aa7e4 mediu 475 KB, dentro dos 540 (lab-critico do #4872)", () => {
  // A catraca obrigou: job 155004131528, JS {"/":451,"/buscar":598,"/imoveis/[id]":506,"/dashboard":475}, nas duas
  // tentativas. Voltar a ter dívida é decisão do coordenador e muda esta trava.
  assert.deepEqual(DIVIDA_JS, {});
});

test("§40: o spec da t9609 julga o JS pela catraca (estouros e dívida a sair), e a contraprova continua", () => {
  const s = readFileSync("tests/e2e/specs/t9609-orcamento-desempenho.spec.ts", "utf8");
  assert.match(s, /const r = catracaJs\(medido, JS_KB_POR_ROTA, DIVIDA_JS\);/);
  assert.match(s, /expect\(r\.estouros, "rotas acima do orçamento de JS \(ou do teto da dívida\)"\)\.toEqual\(\[\]\);/);
  assert.match(s, /expect\(r\.sairDaDivida, "dívida de JS que já cabe no orçamento: tirar da lista"\)\.toEqual\(\[\]\);/);
  assert.match(s, /catracaJs\(\{ "\/": kb \}, JS_KB_POR_ROTA, DIVIDA_JS\)\.estouros, "o instrumento acusa o JS inchado"\)\.toHaveLength\(1\)/);
  assert.doesNotMatch(s, /estourosDeJs\(/, "o JS não é julgado fora da catraca");
});

test("§40: a t9609 e a t9611 estão na lista crítica e correm em paralelo com as outras (sem etiqueta de isolamento)", () => {
  const { fluxos } = JSON.parse(readFileSync("tests/laboratorio/fluxos-criticos.json", "utf8")) as { fluxos: Record<string, string[]> };
  const lista = Object.values(fluxos).flat();
  for (const spec of ["t9609-orcamento-desempenho", "t9611-anuncio-novo-rota"]) {
    assert.ok(lista.includes(spec), `${spec} fora da lista crítica`);
    assert.doesNotMatch(readFileSync(`tests/e2e/specs/${spec}.spec.ts`, "utf8"), /@sensivel-carga|@processo-proprio/, spec);
  }
  assert.deepEqual(fluxos["orcamento-desempenho"], ["t9609-orcamento-desempenho"]);
  assert.deepEqual(fluxos["anuncio-novo"], ["t9611-anuncio-novo-rota"]);
});
