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
import { BLOCOS, BLOCOS_APROVADOS, ZONAS_DA_REFERENCIA, type Largura } from "./blocos-do-anuncio.ts";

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

/** Os defeitos em blocos que a medida aprova e o olho não: | pelo olho | largura | CA-n | bloco | */
const PELO_OLHO = DOC.split("\n")
  .filter((l) => /^\|\s*pelo olho\s*\|/.test(l))
  .map((l) => {
    const c = l.split("|").slice(1, -1).map((x) => x.trim());
    return { largura: Number(c[1]) as Largura, id: c[2], bloco: c[3].replace(/`/g, "") };
  });

/**
 * A lista à parte, fixada aqui: os quatro defeitos achados pelo olho em blocos aprovados na medida. A medida não os vê,
 * por isso só esta trava os segura. Quando uma cura os resolve, saem da lista dos defeitos, da tabela «pelo olho» do
 * levantamento e daqui, no mesmo PR.
 */
const PELO_OLHO_ESPERADO = [
  { largura: 390, id: "CA-8", bloco: "outros" },
  { largura: 390, id: "CA-9", bloco: "outros" },
  { largura: 390, id: "CA-10", bloco: "destaques" },
  { largura: 390, id: "CA-11", bloco: "regras" },
];

test("um defeito num bloco aprovado faz a trava falhar, salvo se estiver na lista à parte «pelo olho»", () => {
  const declarados = new Set(PELO_OLHO.map((p) => `${p.largura} ${p.id}`));
  const soltos = LISTA.filter((d) => d.bloco !== "arranjo" && BLOCOS_APROVADOS[d.largura].includes(d.bloco) && !declarados.has(`${d.largura} ${d.id}`));
  assert.deepEqual(
    soltos.map((d) => `${d.id} (${d.largura} ${d.bloco})`),
    [],
    "bloco aprovado com defeito na lista: ou a cura tira o defeito, ou o bloco não está aprovado",
  );
});

test("a lista «pelo olho» é a fixada, e cada entrada é um defeito da lista, no mesmo bloco aprovado", () => {
  assert.deepEqual(PELO_OLHO, PELO_OLHO_ESPERADO, "a tabela «pelo olho» do levantamento");
  for (const p of PELO_OLHO) {
    const d = LISTA.find((x) => x.id === p.id);
    assert.ok(d, `${p.id}: está na lista «pelo olho» mas não na dos defeitos`);
    assert.equal(d.largura, p.largura, `${p.id}: a largura`);
    assert.equal(d.bloco, p.bloco, `${p.id}: o bloco`);
    assert.ok(BLOCOS_APROVADOS[p.largura].includes(p.bloco), `${p.id}: o bloco ${p.bloco} já não está aprovado, sai da lista «pelo olho»`);
  }
});

test("o CA-11 é só «onde mora o pets» (coordenador): as regras do exemplo são dados, tapados e registados", () => {
  const ca11 = LISTA.find((d) => d.id === "CA-11")!;
  assert.match(ca11.mockup, /^Onde mora o pets/, "o CA-11 começa por dizer que é só a posição dos pets");
  assert.match(ca11.pagina, /Aceita pets/, "o CA-11 diz onde a página põe os pets hoje");
  assert.doesNotMatch(ca11.mockup, /Quatro regras|Crianças|Silêncio/, "o texto e o valor das outras regras são dados, não o CA-11");
  const tapadas = ZONAS_DA_REFERENCIA.filter((z) => z.bloco === "regras" && z.tipo === "dados" && z.larguras.includes(390)).map((z) => z.trecho);
  for (const t of ["Duração", "Pets", "Crianças", "Silêncio"]) assert.ok(tapadas.includes(t), `as regras do exemplo: «${t}» tapado como dados`);
});

test("a contagem dos aprovados a 390 no levantamento é a do mapa (E1 da mordida: «16 dos 19»)", () => {
  const doAnuncio = BLOCOS[390].filter((b) => !b.moldura).length;
  assert.match(DOC, new RegExp(`\\*\\*390:\\*\\* ${BLOCOS_APROVADOS[390].length} dos ${doAnuncio} blocos do anúncio estão aprovados`));
});

test("o levantamento diz de onde vem a medida e o mockup", () => {
  assert.match(DOC, /61b432542/, "o commit do mockup");
  assert.match(DOC, /50401773764/, "a corrida do laboratório com a medida por bloco");
});
