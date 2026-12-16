/*
  ORDEM-DUET-2169 (Pista 3), E972 no lab com PAINEL_SESSAO_SERVIDOR=piloto: com o loading.tsx do #4458 (a CASCA da seção
  no 1º quadro), a corrida das 29 specs da Conta viu DUAS cascas (strict mode: 'conta-menu-lateral' resolved to 2
  elements) em t1623, t1660 e t365, 2 de 2 corridas; sem o #4458, 0 de 2. Enquanto a página chega pelo streaming, a casca
  do carregamento e a casca real coexistem — com os mesmos data-testid, o mesmo landmark "Conta" e o mesmo H1.
  Cura: a casca do carregamento é PROVISÓRIA — o mesmo desenho (o 1º quadro do E972 não muda), mas inert e aria-hidden,
  sem data-testid, sem data-conta-casca e sem H1: não é a Conta de verdade, nem para o leitor de tela nem para o clique.
  Roda: node --test src/components/account/e972-casca-provisoria.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./e972-render-harness/loader.mjs", import.meta.url);
const { CascaConta } = await import("./casca-conta.tsx");

test("E972: a casca real segue com os testids, o landmark e o H1", () => {
  const html = renderToStaticMarkup(h(CascaConta, { ativo: "dados", children: null }));
  // Asserção alterada (cura da casca da Conta, SEQ-1): a barra lateral saiu da casca (estacionada em nav-lateral-conta.tsx);
  // a casca real continua com o landmark (data-conta-casca), o H1 e o cabeçalho com testid, e não traz a lateral.
  assert.doesNotMatch(html, /data-testid="conta-menu-lateral"|aria-label="Conta"/);
  assert.match(html, /data-testid="conta-cabecalho"/);
  assert.match(html, /\sdata-conta-casca="/);
  assert.match(html, /<h1[^>]*data-testid="conta-h1"/);
  assert.doesNotMatch(html, /\sinert|aria-hidden="true"[^>]*data-conta/);
});

test("E972: a casca provisória tem o mesmo desenho, mas é inert, aria-hidden, sem testid, sem data-conta-casca e sem H1", () => {
  const real = renderToStaticMarkup(h(CascaConta, { ativo: "dados", children: null }));
  const prov = renderToStaticMarkup(h(CascaConta, { ativo: "dados", provisoria: true, children: null }));
  const raiz = prov.match(/^<div([^>]*)>/)![1];
  assert.match(raiz, /\sinert(?:=""|\s|>)/);
  assert.match(raiz, /aria-hidden="true"/);
  assert.match(raiz, /\sdata-conta-casca-provisoria="/);
  assert.doesNotMatch(prov, /data-testid=|\sdata-conta-casca="|data-secao=|<h1|aria-current/);
  // O desenho é o mesmo: as mesmas classes, na mesma ordem — só falta a linha de fecho (é do fim da página, não da casca).
  const classes = (s: string) => [...s.matchAll(/class="([^"]*)"/g)].map((m) => m[1]);
  const fecho = real.match(/<p class="([^"]*)" data-testid="conta-fechamento"/)![1];
  assert.deepEqual(classes(prov), classes(real).filter((c) => c !== fecho));
  assert.doesNotMatch(prov, /conta-fechamento/);
});

test("E972: o loading.tsx desenha a casca provisória", () => {
  const loading = readFileSync(new URL("../../app/(dashboard)/dashboard/loading.tsx", import.meta.url), "utf8");
  assert.match(loading, /<CascaConta ativo=\{secao\} topoDireita=\{secao === "perfil"\} provisoria>\{null\}<\/CascaConta>/);
});
