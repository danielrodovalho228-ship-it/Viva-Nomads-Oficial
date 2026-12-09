/* Roda: node --test src/lib/vitrine/e1350-publicados-exemplo.test.ts
  E1350 (classe B, família I2; ORDEM-DUET-1999) — "publicados" e contagens sem "de exemplo" onde só há exemplos.

  UMA condição, a do E1294 (não há imóvel real publicado: haImovelReal sobre listProperties(), com isExemplo). Nenhum
  texto lê a sua própria condição. Enquanto só há exemplos, cada ocorrência diz "anúncios de exemplo" e cada contagem
  leva "de exemplo"; com o primeiro imóvel real (um id UUID semeado na lista), tudo volta sozinho.

  Superfícies varridas (páginas públicas):
    S1 home — contagens dos atalhos de categoria
    S2 /cidades/[cidade] — título com a contagem, estado vazio, linha da média por bairro, total de cada bairro
    S3 /cidades/[cidade]/[polo] (polo) — título "N anúncios nesta região", estado vazio
    S4 página do bairro — resumo, FAQ (vazio e média), estado vazio, título, "Ver todos os N", vizinhos
    S5 /imoveis-perto-de/[slug] — título com a contagem, estado vazio
    S6 /proprietario/exemplo-N — "N imóveis na Viva"
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  contagemDeAnuncios,
  contagemDeImoveis,
  textoBairroSemImoveis,
  textoCidadeSemImoveis,
  textoMediaDosBairros,
  textoSemImoveisPerto,
  vitrineSoDeExemplos,
} from "./so-exemplos.ts";
import { contagemDaBusca } from "../busca/titulo-busca.ts";
import { perguntasDoBairro, resumoDoBairro } from "../bairros.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = process.cwd();
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8"));

const SO_EXEMPLOS = [{ id: "exemplo-1" }, { id: "exemplo-2" }, { id: "uberlandia-centro-3" }];
const COM_UM_REAL = [...SO_EXEMPLOS, { id: "3f6c1a2e-9b7d-4c1e-8a5f-2d4b6e8f0a1c" }];

/** Os dois estados vêm da condição única, nunca escritos à mão no teste. */
const ESTADOS = [
  { nome: "só exemplos", so: vitrineSoDeExemplos(SO_EXEMPLOS) },
  { nome: "com um imóvel real semeado", so: vitrineSoDeExemplos(COM_UM_REAL) },
] as const;

test("C0 a condição única: só exemplos → true; um id real semeado → false; lista vazia → true (nenhum real)", () => {
  assert.equal(vitrineSoDeExemplos(SO_EXEMPLOS), true);
  assert.equal(vitrineSoDeExemplos(COM_UM_REAL), false);
  assert.equal(vitrineSoDeExemplos([]), true);
});

/** Só exemplos: nada de "publicad" e "exemplo" presente. Com real: sem "exemplo". */
function doisEstados(rotulo: string, f: (so: boolean) => string | string[]) {
  for (const { nome, so } of ESTADOS) {
    const txt = ([] as string[]).concat(f(so)).join(" | ");
    if (so) {
      assert.doesNotMatch(txt, /publicad/i, `${rotulo} (${nome}) ainda diz "publicado": ${txt}`);
      assert.match(txt, /de exemplo/, `${rotulo} (${nome}) não diz "de exemplo": ${txt}`);
    } else {
      assert.doesNotMatch(txt, /exemplo/i, `${rotulo} (${nome}) ainda fala de exemplo: ${txt}`);
    }
  }
}

test("C1 contagens: 'de exemplo' só enquanto só há exemplos; singular e plural", () => {
  assert.equal(contagemDeImoveis(1, true), "1 imóvel de exemplo");
  assert.equal(contagemDeImoveis(3, true), "3 imóveis de exemplo");
  assert.equal(contagemDeImoveis(1, false), "1 imóvel");
  assert.equal(contagemDeImoveis(3, false), "3 imóveis");
  assert.equal(contagemDeAnuncios(1, true), "1 anúncio de exemplo");
  assert.equal(contagemDeAnuncios(4, true), "4 anúncios de exemplo");
  assert.equal(contagemDeAnuncios(4, false), "4 anúncios");
});

test("S1 home — contagem dos atalhos nos dois estados", () => {
  doisEstados("S1 atalho", (so) => contagemDeImoveis(5, so));
});

test("S2 cidade — título, vazio, média, total do bairro nos dois estados", () => {
  doisEstados("S2 título", (so) => contagemDaBusca({ n: 15, local: "Uberlândia", soExemplos: so }));
  doisEstados("S2 vazio", (so) => textoCidadeSemImoveis("Uberlândia", so));
  doisEstados("S2 média", (so) => textoMediaDosBairros(so));
  doisEstados("S2 bairro", (so) => contagemDeImoveis(2, so));
  // Sem imóvel nenhum, a contagem da busca continua "Nenhum imóvel com estes filtros" (não há o que contar).
  assert.equal(contagemDaBusca({ n: 0, soExemplos: true }), "Nenhum imóvel com estes filtros");
  assert.equal(contagemDaBusca({ n: 15, local: "Uberlândia", soExemplos: true }), "15 imóveis de exemplo em Uberlândia");
  assert.equal(contagemDaBusca({ n: 15, local: "Uberlândia" }), "15 imóveis em Uberlândia");
});

test("S3 polo — título e vazio nos dois estados", () => {
  doisEstados("S3 título", (so) => `${contagemDeAnuncios(3, so)} nesta região`);
  doisEstados("S3 vazio", (so) => textoSemImoveisPerto("perto de UFU Santa Mônica", so));
});

test("S4 bairro — resumo, FAQ, vazio, título, ver todos, vizinhos nos dois estados", () => {
  doisEstados("S4 resumo", (so) => resumoDoBairro("Centro", "Uberlândia", 3, so));
  doisEstados("S4 resumo (1)", (so) => resumoDoBairro("Centro", "Uberlândia", 1, so));
  doisEstados("S4 FAQ vazio", (so) => perguntasDoBairro("Martins", "Uberlândia", null, 0, so)[0].a);
  doisEstados("S4 FAQ há imóveis", (so) => perguntasDoBairro("Centro", "Uberlândia", null, 3, so)[0].a);
  // Só exemplos: a resposta não começa por "Sim." (não há imóvel real no bairro).
  assert.doesNotMatch(perguntasDoBairro("Centro", "Uberlândia", null, 3, true)[0].a, /^Sim\./);
  doisEstados("S4 FAQ média", (so) => perguntasDoBairro("Centro", "Uberlândia", 2500, 3, so)[1].a);
  doisEstados("S4 vazio", (so) => textoBairroSemImoveis("Martins", so));
  doisEstados("S4 título", (so) => contagemDeAnuncios(3, so));
  doisEstados("S4 ver todos/vizinhos", (so) => contagemDeImoveis(15, so));
});

test("S5 imóveis perto de — título e vazio nos dois estados", () => {
  doisEstados("S5 título", (so) => `${contagemDeImoveis(2, so)} perto da UFU`);
  doisEstados("S5 vazio", (so) => textoSemImoveisPerto("perto da UFU", so));
});

test("S6 perfil de exemplo — contagem nos dois estados", () => {
  doisEstados("S6 contagem", (so) => `${contagemDeImoveis(3, so)} na Viva`);
});

/* ── Estático: cada superfície lê a condição única (servidor) e os textos das funções; nenhuma tem texto próprio. ── */
const SUPERFICIES: { s: string; arq: string; funcoes: string[] }[] = [
  { s: "S1", arq: "src/components/home/atalhos-categoria.tsx", funcoes: ["contagemDeImoveis"] },
  { s: "S2", arq: "src/app/(public)/cidades/[cidade]/page.tsx", funcoes: ["contagemDaBusca", "textoCidadeSemImoveis", "textoMediaDosBairros", "contagemDeImoveis"] },
  { s: "S3", arq: "src/app/(public)/cidades/[cidade]/[polo]/page.tsx", funcoes: ["contagemDeAnuncios", "textoSemImoveisPerto"] },
  { s: "S4", arq: "src/components/cidades/bairro-pagina.tsx", funcoes: ["resumoDoBairro", "perguntasDoBairro", "textoBairroSemImoveis", "contagemDeAnuncios", "contagemDeImoveis"] },
  { s: "S5", arq: "src/app/(public)/imoveis-perto-de/[slug]/page.tsx", funcoes: ["contagemDeImoveis", "textoSemImoveisPerto"] },
  { s: "S6", arq: "src/app/(public)/proprietario/[id]/perfil-exemplo.tsx", funcoes: ["contagemDeImoveis"] },
];

/** Cada chamada das funções passa a condição (a variável soExemplos ou !haReal), nunca um literal. */
function chamadas(fonte: string, nome: string): string[] {
  const out: string[] = [];
  for (const m of fonte.matchAll(new RegExp(`\\b${nome}\\(`, "g"))) {
    let i = m.index! + m[0].length;
    let prof = 1;
    for (; i < fonte.length && prof > 0; i++) {
      if (fonte[i] === "(") prof++;
      else if (fonte[i] === ")") prof--;
    }
    out.push(fonte.slice(m.index!, i));
  }
  return out;
}

for (const { s, arq, funcoes } of SUPERFICIES) {
  test(`${s} estático — ${arq}: textos das funções, com a condição única; sem "publicad" nem contagem à mão`, () => {
    const f = ler(arq);
    for (const nome of funcoes) {
      const cs = chamadas(f, nome);
      assert.ok(cs.length > 0, `${s}: ${arq} não usa ${nome}`);
      for (const c of cs) assert.match(c, /soExemplos|!haReal/, `${s}: ${c} não passa a condição única`);
    }
    // Nenhum "publicado(s)" escrito na superfície (o futuro "quando o primeiro imóvel for publicado" é a única exceção).
    const semFuturo = f.replace(/quando o primeiro imóvel for publicado/g, "");
    assert.doesNotMatch(semFuturo, /publicad/i, `${s}: ${arq} ainda escreve "publicado"`);
    // Nenhuma contagem escrita à mão ("imóvel" : "imóveis" / "anúncio" : "anúncios").
    assert.doesNotMatch(f, /"imóvel"\s*:\s*"imóveis"|"anúncio"\s*:\s*"anúncios"/, `${s}: ${arq} conta à mão`);
    assert.doesNotMatch(f, /\$\{[^}]+\}\s*imóveis na Viva/, `${s}: ${arq} conta à mão`);
  });
}

test("L1 a condição vem de um só lugar: as páginas leem lerVitrineSoDeExemplos (listProperties, sem incluirTeste)", () => {
  const leitor = ler("src/lib/data/vitrine.ts");
  assert.match(leitor, /export async function lerVitrineSoDeExemplos\(\)/);
  assert.match(leitor, /vitrineSoDeExemplos\(await listProperties\(\)\)/);
  for (const arq of [
    "src/app/(public)/cidades/[cidade]/page.tsx",
    "src/app/(public)/cidades/[cidade]/[polo]/page.tsx",
    "src/app/(public)/imoveis-perto-de/[slug]/page.tsx",
    "src/app/(public)/proprietario/[id]/page.tsx",
  ]) {
    const f = ler(arq);
    assert.match(f, /await lerVitrineSoDeExemplos\(\)/, `${arq} não lê a condição única`);
    assert.doesNotMatch(f, /haImovelReal\(|soHaExemplos\(/, `${arq} calcula a condição por conta própria`);
  }
  // A home já tem a lista inteira: usa a MESMA função pura sobre ela (sem segunda leitura), e passa haReal aos atalhos.
  const home = ler("src/app/(public)/page.tsx");
  assert.match(home, /const haReal = !vitrineSoDeExemplos\(todos\)/);
  assert.doesNotMatch(home, /haImovelReal\(/);
  // O polo entrega a condição à página do bairro.
  assert.match(ler("src/app/(public)/cidades/[cidade]/[polo]/page.tsx"), /<BairroPagina[^>]*soExemplos=\{soExemplos\}/);
  assert.match(ler("src/app/(public)/proprietario/[id]/page.tsx"), /<PerfilExemplo[^>]*soExemplos=\{/);
});

/* ── Delta (ORDEM-DUET-2078): textos aprovados pelo coordenador, com UMA correcção de marca — "do Viva Nomads" → "da Viva Nomads". ── */
test("M1 marca: os textos do PR dizem \"da Viva Nomads\", nunca \"do Viva Nomads\" (nos dois estados)", () => {
  for (const { nome, so } of ESTADOS) {
    const todos = [
      resumoDoBairro("Centro", "Uberlândia", 3, so),
      resumoDoBairro("Centro", "Uberlândia", 1, so),
      ...[0, 3].flatMap((n) => perguntasDoBairro("Centro", "Uberlândia", 2500, n, so).flatMap((f) => [f.q, f.a])),
      ...[0, 3].flatMap((n) => perguntasDoBairro("Centro", "Uberlândia", null, n, so).flatMap((f) => [f.q, f.a])),
      textoCidadeSemImoveis("Uberlândia", so),
      textoMediaDosBairros(so),
      textoBairroSemImoveis("Martins", so),
      textoSemImoveisPerto("perto da UFU", so),
      contagemDeAnuncios(3, so),
      contagemDeImoveis(3, so),
      contagemDaBusca({ n: 15, local: "Uberlândia", soExemplos: so }),
    ].join(" | ");
    assert.doesNotMatch(todos, /\bdo Viva\b/, `(${nome}) ainda diz "do Viva": ${todos}`);
    // A frase do FAQ com imóveis leva a marca, e com "da".
    assert.match(perguntasDoBairro("Centro", "Uberlândia", null, 3, so)[0].a, /Os imóveis da Viva Nomads /, `(${nome}) FAQ sem "da Viva Nomads"`);
  }
  // Estático: nenhuma "do Viva" no módulo dos textos do bairro nem no dos textos de exemplo.
  for (const arq of ["src/lib/bairros.ts", "src/lib/vitrine/so-exemplos.ts"]) assert.doesNotMatch(ler(arq), /\bdo Viva\b/, `${arq} ainda diz "do Viva"`);
});
