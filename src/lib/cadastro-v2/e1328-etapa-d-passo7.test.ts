/*
  E1328 (Cadastro v2, etapa D, Passo 7 — Título e descrição): a fiação do assistente real com a vista aprovada (TituloVista).
   • O cabeçalho do desenho: "Título e descrição" e a linha de ajuda; o passo dentro de v2-conteudo.
   • A vista partilhada pelo protótipo e pelo real: o título até 60 (o do desenho), a descrição até 600, com o contador.
   • A descrição curta diz a frase aprovada junto do campo (ERRO_DA_ETAPA[7]); o mínimo continua o de sempre (60).
   • A "Sugestão" do desenho é a de TÍTULO: pronta e diferente do que está no campo; "Editar e usar" põe-na no título,
     cortada no limite do campo — só no clique do dono (E613). O pedido continua sem gravar nada.
   • W-1: a sugestão de descrição (com o "a caminho" e o aviso do limite) fica num grupo fechado depois do conteúdo, só
     quando há o que dizer; "Usar esta sugestão" só preenche a descrição vazia.
  Roda: node --test src/lib/cadastro-v2/e1328-etapa-d-passo7.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { AJUDA, ERRO_DA_ETAPA, PERGUNTA, TITULO_GRUPOS } from "../prototipos/cadastro/textos.ts";
import { MIN_DESCRICAO } from "../anuncio/prontidao.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));
const PAGINA = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
const PROTO = ler("components/cadastro-v2/etapas-6-10.tsx");
const TELA = ler("app/(dashboard)/dashboard/imoveis/novo/etapa-titulo.tsx");

const blocoPasso7 = () => {
  const i = PAGINA.indexOf("{step === ETAPA.descricao && (");
  assert.ok(i > 0, "o bloco do Passo 7");
  return PAGINA.slice(i, PAGINA.indexOf("{(step === ETAPA.preco || step === ETAPA.disponibilidade) && (", i));
};
const conteudo = () => {
  const b = blocoPasso7();
  return b.slice(b.indexOf('<div data-testid="v2-conteudo">'), b.indexOf("<GruposFechados"));
};
const grupos = () => {
  const b = blocoPasso7();
  return b.slice(b.indexOf("<GruposFechados"));
};

test("o cabeçalho do desenho, com a ajuda; o passo dentro de v2-conteudo, com a vista partilhada", () => {
  assert.equal(PERGUNTA[7], "Título e descrição");
  assert.equal(AJUDA[7], "O título aparece na busca. A descrição, na página do anúncio.");
  assert.match(PAGINA, /\) : step === ETAPA\.descricao \? \(\s*<CabecalhoPasso pergunta=\{PERGUNTA\[7\]\} ajuda=\{AJUDA\[7\]\} testidPergunta="passo-titulo" \/>/);
  assert.match(conteudo(), /^<div data-testid="v2-conteudo">\s*<EtapaTitulo\b[^]*\/>\s*<\/div>\s*$/);
  assert.match(PROTO, /export function EtapaTitulo\([^]*?<TituloVista\b/);
  assert.match(TELA, /<TituloVista\b/);
  assert.doesNotMatch(blocoPasso7(), /EtapaEncontramos|parte="descricao"/, "o cartão antigo saiu");
});

test("a descrição curta diz a frase aprovada; o mínimo continua o de sempre", () => {
  assert.equal(MIN_DESCRICAO, 60);
  assert.match(ERRO_DA_ETAPA[7].mensagem, /pelo menos 60 caracteres/);
  assert.match(PAGINA, /if \(s === ETAPA\.descricao && description\.trim\(\)\.length < MIN_DESCRICAO\)\s*e\.descricao = ERRO_DA_ETAPA\[7\]\.mensagem;/);
  assert.match(conteudo(), /erros=\{erros\}/);
  assert.match(TELA, /erro=\{p\.erros\.descricao\}/);
  assert.match(TELA, /erroTitulo=\{p\.erros\.titulo\}/);
});

test("a Sugestão de título: pronta e diferente do campo; 'Editar e usar' põe-na no título, cortada em 60", () => {
  assert.match(conteudo(), /sugestaoTitulo=\{estadoSugestao !== "carregando" && sugestaoTexto && sugestaoTexto\.titulo\.slice\(0, TITULO\.maxTitulo\) !== title \? sugestaoTexto\.titulo : null\}/);
  assert.match(conteudo(), /aoUsarSugestao=\{\(\) => usarSugestao\("titulo"\)\}/);
  const usar = PAGINA.slice(PAGINA.indexOf("function usarSugestao"), PAGINA.indexOf("function usarSugestao") + 600);
  assert.match(usar, /if \(qual === "titulo"\) \{\s*setTitle\(sugestaoTexto\.titulo\.slice\(0, TITULO\.maxTitulo\)\);\s*return;\s*\}/);
  assert.match(TELA, /sugestao=\{p\.sugestaoTitulo\}/);
});

test("digitar tira a marca de sugerido; a descrição continua a desligar o aceite da IA", () => {
  assert.match(conteudo(), /setTitle=\{\(v\) => \{\s*setTitle\(v\);\s*tirarSugestao\("titulo"\);\s*\}\}/);
  assert.match(conteudo(), /setDescription=\{\(v\) => \{\s*camposImovel\.setDescription\(v\);\s*tirarSugestao\("descricao"\);\s*\}\}/);
  assert.match(PAGINA, /setDescription: \(v: string\) => \{\s*setDescription\(v\);\s*setDescricaoGeradaPorIa\(false\);/);
});

test("W-1: a sugestão de descrição num grupo fechado, só quando há o que dizer; 'Usar' só na descrição vazia", () => {
  assert.equal(TITULO_GRUPOS.sugestaoDescricao, "Sugestão para a descrição");
  const g = grupos();
  assert.match(g, /\.\.\.\(estadoSugestao === "carregando" \|\| avisoSugestao \|\| \(sugestaoTexto && !description\.trim\(\)\)\s*\? \[/);
  assert.match(g, /id: "sugestao-descricao",\s*titulo: TITULO_GRUPOS\.sugestaoDescricao/);
  assert.match(g, /descricao=\{sugestaoTexto && !description\.trim\(\) \? sugestaoTexto\.descricao : null\}/);
  assert.match(g, /usar=\{\(\) => usarSugestao\("descricao"\)\}/);
  const usar = PAGINA.slice(PAGINA.indexOf("function usarSugestao"), PAGINA.indexOf("function usarSugestao") + 900);
  assert.match(usar, /const recebe = camposParaUsarSugestao\(textoAtual\.current\);\s*if \(recebe\.descricao\) setDescription\(sugestaoTexto\.descricao\);/);
});
