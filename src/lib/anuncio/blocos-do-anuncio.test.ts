/*
  Fatia 4: o mapa dos blocos da medida por bloco e o registo das zonas (cercas 1, 3 e 5 do coordenador).
  Roda: node --test src/lib/anuncio/blocos-do-anuncio.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BLOCOS, BLOCOS_APROVADOS, NOTAS_DE_DESENHO, seletorNaPagina } from "./blocos-do-anuncio.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { zonaValida } from "./fidelidade-por-bloco.ts";

const ORDEM_SECOES = ["sobre", "destaques", "localizacao", "perto", "caminho", "disponibilidade", "incluso", "trabalho", "regras", "bom-saber", "nivel", "privacidade", "avaliacoes", "proprietario", "outros"];
const LEIA_ME = readFileSync(new URL("../../../docs/capturas/anuncio-novo/LEIA-ME.md", import.meta.url), "utf8");

test("os blocos de cada largura têm ids únicos e trazem as 15 secções da página, pela ordem", () => {
  for (const l of [390, 1280] as const) {
    const ids = BLOCOS[l].map((b) => b.id);
    assert.equal(new Set(ids).size, ids.length, `${l}: ids repetidos`);
    assert.deepEqual(ids.filter((i) => ORDEM_SECOES.includes(i)), ORDEM_SECOES, `${l}: as secções pela ordem`);
  }
});

test("a 390, o topo do mockup: cabeçalho, faixa, galeria, cabeça (título, nota, custos) e a barra de baixo no fim", () => {
  assert.deepEqual(BLOCOS[390].slice(0, 4).map((b) => b.id), ["cabecalho", "faixa", "galeria", "cabeca"]);
  assert.equal(BLOCOS[390].at(-1)!.id, "barra");
  assert.ok(!BLOCOS[390].some((b) => b.id === "preco"), "a 390 os custos estão na cabeça");
  assert.ok(BLOCOS[1280].some((b) => b.id === "preco"), "a 1280 a caixa do preço é um bloco");
});

test("o cabeçalho é moldura nas duas larguras (comum a todas as páginas), e é o único bloco-moldura", () => {
  for (const l of [390, 1280] as const) assert.deepEqual(BLOCOS[l].filter((b) => b.moldura).map((b) => b.id), ["cabecalho"]);
});

test("cerca 3: cada nota de desenho é uma zona válida do tipo nota, de um bloco que existe, e está no LEIA-ME", () => {
  for (const n of NOTAS_DE_DESENHO) {
    assert.equal(n.tipo, "nota");
    assert.ok(zonaValida(n), n.trecho);
    for (const l of n.larguras) assert.ok(BLOCOS[l].some((b) => b.id === n.bloco), `${n.bloco} a ${l}`);
    assert.ok(LEIA_ME.includes(n.trecho), `o LEIA-ME lista a nota «${n.trecho}»`);
  }
});

test("cerca 5: os blocos aprovados existem e nenhum é moldura", () => {
  for (const l of [390, 1280] as const)
    for (const id of BLOCOS_APROVADOS[l]) {
      const b = BLOCOS[l].find((x) => x.id === id);
      assert.ok(b, `${id} a ${l}`);
      assert.ok(!b.moldura, `${id} é moldura`);
    }
});

test("cada bloco que não é moldura tem a âncora na página: data-bloco no componente, ou o seletor próprio", () => {
  const fonte = ["../../components/anuncio-novo/anuncio-novo.tsx", "../../components/property/barra-fixa-celular.tsx"]
    .map((f) => fonteSemComentarios(readFileSync(new URL(f, import.meta.url), "utf8")))
    .join("\n");
  for (const l of [390, 1280] as const)
    for (const b of BLOCOS[l].filter((x) => !x.moldura)) {
      const sel = seletorNaPagina(b);
      const ancora = sel.match(/^\[([a-z-]+)="([^"]+)"\]$/);
      assert.ok(ancora, `${b.id}: seletor ${sel}`);
      assert.ok(fonte.includes(`${ancora[1]}="${ancora[2]}"`), `${b.id} a ${l}: falta ${sel} na página`);
    }
});
