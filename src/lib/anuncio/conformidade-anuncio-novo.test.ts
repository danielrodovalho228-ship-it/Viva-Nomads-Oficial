/*
  Levantamento de conformidade da página nova do anúncio × o mockup pagina-anuncio-ube003-completa (17/12, ramo
  mockups, 61b432542). A lista dos defeitos está em docs/capturas/anuncio-novo/CONFORMIDADE.md; esta trava prende-a
  ao mapa dos blocos: nenhum bloco por aprovar fica sem defeito nomeado, e cada defeito tem bloco, largura, o que o
  mockup mostra e o que a página faz hoje.
  Roda: node --test src/lib/anuncio/conformidade-anuncio-novo.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BLOCOS, BLOCOS_APROVADOS, type Largura } from "./blocos-do-anuncio.ts";

const DOC = readFileSync(new URL("../../../docs/capturas/anuncio-novo/CONFORMIDADE.md", import.meta.url), "utf8");

interface Defeito {
  id: string;
  largura: Largura;
  bloco: string;
  mockup: string;
  pagina: string;
}

/** As linhas da tabela dos defeitos: | CA-n | largura | bloco | o mockup | a página hoje | */
function defeitos(md: string): Defeito[] {
  return md
    .split("\n")
    .filter((l) => /^\|\s*CA-\d+\s*\|/.test(l))
    .map((l) => {
      const c = l.split("|").slice(1, -1).map((x) => x.trim());
      return { id: c[0], largura: Number(c[1]) as Largura, bloco: c[2].replace(/`/g, ""), mockup: c[3] ?? "", pagina: c[4] ?? "" };
    });
}

const LISTA = defeitos(DOC);

/** Os blocos que passam na medida mas ainda não estão aprovados: | conforme | largura | bloco | porquê | */
const CONFORMES = DOC.split("\n")
  .filter((l) => /^\|\s*conforme\s*\|/.test(l))
  .map((l) => {
    const c = l.split("|").slice(1, -1).map((x) => x.trim());
    return { largura: Number(c[1]) as Largura, bloco: c[2].replace(/`/g, ""), porque: c[3] ?? "" };
  });

test("a lista tem defeitos, com ids únicos e seguidos (CA-1, CA-2, …)", () => {
  assert.ok(LISTA.length > 0, "a lista dos defeitos está vazia");
  assert.deepEqual(
    LISTA.map((d) => d.id),
    LISTA.map((_, i) => `CA-${i + 1}`),
  );
});

test("cada defeito tem largura e bloco do mapa, o que o mockup mostra e o que a página faz hoje", () => {
  for (const d of LISTA) {
    assert.ok(d.largura === 390 || d.largura === 1280, `${d.id}: largura ${d.largura}`);
    const ids = BLOCOS[d.largura].filter((b) => !b.moldura).map((b) => b.id);
    assert.ok(d.bloco === "arranjo" || ids.includes(d.bloco), `${d.id}: o bloco «${d.bloco}» não existe a ${d.largura}`);
    assert.ok(d.mockup.length >= 10, `${d.id}: falta o que o mockup mostra`);
    assert.ok(d.pagina.length >= 10, `${d.id}: falta o que a página faz hoje`);
  }
});

test("nenhum bloco por aprovar fica sem defeito nomeado, nas duas larguras", () => {
  for (const largura of [390, 1280] as const) {
    const porAprovar = BLOCOS[largura].filter((b) => !b.moldura && !BLOCOS_APROVADOS[largura].includes(b.id)).map((b) => b.id);
    const comDefeito = new Set(LISTA.filter((d) => d.largura === largura).map((d) => d.bloco));
    const conformes = new Set(CONFORMES.filter((c) => c.largura === largura).map((c) => c.bloco));
    assert.deepEqual(porAprovar.filter((id) => !comDefeito.has(id) && !conformes.has(id)), [], `${largura}: blocos por aprovar sem defeito nem conformidade`);
  }
});

test("um bloco conforme por aprovar existe no mapa, diz porquê, e não tem defeito nem está já aprovado", () => {
  for (const c of CONFORMES) {
    assert.ok(BLOCOS[c.largura]?.some((b) => b.id === c.bloco && !b.moldura), `conforme: «${c.bloco}» não existe a ${c.largura}`);
    assert.ok(c.porque.length >= 10, `conforme ${c.largura} ${c.bloco}: falta o porquê`);
    assert.ok(!BLOCOS_APROVADOS[c.largura].includes(c.bloco), `conforme ${c.largura} ${c.bloco}: já está aprovado, sai da lista`);
    assert.ok(!LISTA.some((d) => d.largura === c.largura && d.bloco === c.bloco), `conforme ${c.largura} ${c.bloco}: tem defeito na lista`);
  }
});

test("o levantamento diz de onde vem a medida e o mockup", () => {
  assert.match(DOC, /61b432542/, "o commit do mockup");
  assert.match(DOC, /50401773764/, "a corrida do laboratório com a medida por bloco");
});
