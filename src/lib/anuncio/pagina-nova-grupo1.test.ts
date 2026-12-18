/*
  Página nova do anúncio, grupo 1 da fidelidade: o topo da 390 (faixa, galeria e cabeça com os custos), pela medida por
  bloco (decisão do coordenador de 18/12). Travas do que as regras decididas pedem e o mockup não mostra igual:
   • a caução na cabeça segue a REGRA_CAUCAO (nunca o valor da linha numérica de composicaoDeCustos), tapada como regra;
   • os custos da cabeça só no celular, e a coluna do preço só a partir de md (a 390 o pedido é pela barra de baixo);
   • a galeria tapa-se como dados, sem o selo (o «Pronto para Morar» passa a pílula da cabeça);
   • o leitor dos blocos: os ícones de letra não contam como texto, cada texto leva a caixa, as zonas procuram-se dentro
     do seu bloco, «linha» tapa o pai e o tipo vem da definição.
  Roda: node --test src/lib/anuncio/pagina-nova-grupo1.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { EA } from "./anuncio-novo-estilo.ts";
import { BLOCOS_APROVADOS, RAZOES_DA_PAGINA } from "./blocos-do-anuncio.ts";

const ler = (f: string) => fonteSemComentarios(readFileSync(new URL(f, import.meta.url), "utf8"));
const CABECA = ler("../../components/anuncio-novo/cabeca.tsx");
const PAGINA = ler("../../components/anuncio-novo/anuncio-novo.tsx");
const LEITOR = ler("../../../docs/capturas/anuncio-novo/referencia-celular.mjs");

test("G1-1: a caução da cabeça é a REGRA_CAUCAO, tapada como regra; a linha numérica da composição sai", () => {
  assert.match(
    CABECA,
    /<div data-fidelidade="tapar" data-fidelidade-tipo=\{R\.caucao\.tipo\} data-fidelidade-razao=\{R\.caucao\.razao\} data-testid="anuncio-novo-caucao-cabeca">\s*<div className=\{EA\.custoLinha\}>\s*<span className=\{EA\.custoRotulo\}>\{ROTULO_CAUCAO\}<\/span>\s*<\/div>\s*<p className=\{EA\.custoNota\}>\{REGRA_CAUCAO\}<\/p>/,
  );
  assert.doesNotMatch(CABECA, /ROTULO_CAUCAO\}[^<]*valor=/);
  assert.match(CABECA, /const foraDoMes = c\.foraDoMes\.filter\(\(l\) => l\.chave !== "caucao"\);/);
  assert.match(CABECA, /\{foraDoMes\.map\(/);
  assert.doesNotMatch(CABECA, /c\.foraDoMes\.map\(/);
  // O tipo de cada zona da página (cerca 3): a caução é regra; as fotos e os custos do cadastro são dados.
  const tipos = Object.fromEntries(Object.entries(RAZOES_DA_PAGINA).map(([k, z]) => [k, z.tipo]));
  assert.deepEqual(tipos, { fotos: "dados", divisaoDoMes: "dados", limpezas: "dados", contas: "dados", caucao: "regra", nota: "nota", destaques: "dados", local: "dados", caminho: "regra", incluso: "dados", trabalho: "dados", regras: "dados", bomSaber: "regra", privacidade: "dados", avaliacoes: "dados", avaliacoesExemplo: "regra", proprietario: "dados", proprietarioExemplo: "regra", outros: "dados", barra: "dados", barraExemplo: "regra" });
});

test("G1-2: os custos da cabeça só no celular; a coluna do preço só a partir de md", () => {
  assert.equal(EA.custos, "md:hidden");
  assert.equal(EA.precoColuna, "hidden md:block");
  assert.match(CABECA, /<div className=\{EA\.custos\} data-testid="anuncio-novo-custos">/);
  assert.match(CABECA, /className=\{`\$\{EA\.resposta\} \$\{EA\.custos\}`\}/);
  assert.match(PAGINA, /<aside className=\{EA\.precoColuna\}>/);
  // O espaço da cabeça ao primeiro cartão: 12 px a 390 (como no mockup), 24 px a partir de md.
  assert.match(EA.colunas, /^mt-\[12px\] md:mt-\[24px\] /);
});

test("G1-3: a galeria tapa-se como dados (as fotos) e não leva o selo, que é a pílula da cabeça", () => {
  assert.match(PAGINA, /data-bloco="galeria" data-fidelidade="tapar" data-fidelidade-tipo=\{RAZOES_DA_PAGINA\.fotos\.tipo\} data-fidelidade-razao=\{RAZOES_DA_PAGINA\.fotos\.razao\}/);
  assert.match(PAGINA, /<PropertyGallery photos=\{property\.photos\} title=\{property\.title\} acoes=\{acoes\} \/>/);
  assert.doesNotMatch(PAGINA, /readyToLive=/);
  assert.match(PAGINA, /prontoParaMorar=\{Boolean\(property\.readyToLiveBadge\)\}/);
  assert.match(CABECA, /\{prontoParaMorar && <span className=\{EA\.pilulaVerde\}>Pronto para Morar<\/span>\}/);
});

test("G1-4: a nota e o tempo de resposta vêm só das regras de sempre (5 avaliações; resposta com dado real)", () => {
  assert.match(PAGINA, /const nota = textoNotaPublica\(property\);/);
  assert.match(PAGINA, /linhaDaNota=\{\[nota, local\]\.filter\(Boolean\)\.join\(" · "\)\}/);
  assert.match(PAGINA, /linhaRespostaJuntoAoPreco\(donoExemplo\.nome, respostaExemploLabel\(donoExemplo\.respostaHoras\)\)/);
  assert.match(PAGINA, /linhaRespostaJuntoAoPreco\(dados\.proprietario\?\.nome, dados\.proprietario\?\.resposta\?\.tempo\)/);
  assert.match(CABECA, /\{resposta && \(/);
});

test("G1-5: o leitor dos blocos — ícones de letra fora, caixa por texto, zonas no seu bloco, linha e tipo", () => {
  assert.match(LEITOR, /if \(!\/\[\\p\{L\}\\p\{N\}\]\/u\.test\(texto\)\) continue;/);
  assert.match(LEITOR, /caixa: caixaDe\(\[e\]\),/);
  assert.match(LEITOR, /doBloco\.set\(b\.id, achados\);/);
  assert.match(LEITOR, /const onde = doBloco\.get\(n\.bloco\) \?\? \[r\];/);
  assert.match(LEITOR, /if \(els\.length !== 1\) faltam\.push/);
  assert.match(LEITOR, /tipo: n\.tipo \?\? "nota", trecho: n\.trecho, \.\.\.caixaDe\(\[n\.linha \? els\[0\]\.parentElement : els\[0\]\]\)/);
});

test("G1-6: o grupo 1 fica preso pela t9612 (cerca 5): faixa, galeria e cabeça aprovadas a 390", () => {
  for (const id of ["faixa", "galeria", "cabeca"]) assert.ok(BLOCOS_APROVADOS[390].includes(id), id);
});
