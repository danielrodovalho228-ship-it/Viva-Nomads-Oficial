/* Roda: node --test src/lib/anuncio/e1346-sugestao-preco.test.ts
  E1346 (ORDEM-DUET-1964 e ORDEM-DUET-1970) — o Passo 8 (preço) e a sugestão da conta do W-3 (a mediana dos anúncios
  ATIVOS parecidos: mesma cidade e mesmos quartos, de preferência o mesmo bairro; pelo menos 3; arredondada a R$ 50).
  A conta não muda. Três estados, pela chave (cidade + quartos):
    - chave posta e ≥3 parecidos → o número e o botão "Usar a sugestão" (o preço continua vazio até o dono escolher);
    - chave posta e <3 parecidos → a linha honesta, sem botão e sem número;
    - sem chave → nada (ainda não há região para comparar).
  Uma leitura que falha não é "poucos parecidos": fica o silêncio, nunca uma afirmação sem prova.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { ROTULO_USAR_SUGESTAO, TEXTO_SEM_PARECIDOS, textoSugestaoPreco } from "./nada-nasce-decidido.ts";
import { MIN_COMPARAVEIS, chaveDaRegiao, estadoSugestaoPreco, regiaoDosComparaveis, sugestaoDaRegiao } from "./sugestoes-cadastro.ts";

const RAIZ = join(import.meta.dirname, "..", "..", "..");
const NOVO = "src/app/(dashboard)/dashboard/imoveis/novo";
const ler = (rel: string) => fonteSemComentarios(readFileSync(join(RAIZ, rel), "utf8"));

test("T1 o texto da linha honesta (decisão do Gerente, ORDEM-DUET-1970) e os textos de sempre", () => {
  assert.equal(TEXTO_SEM_PARECIDOS, "Ainda não há imóveis parecidos suficientes na região para sugerir um valor.");
  assert.equal(textoSugestaoPreco("R$ 3.300"), "Sugestão para imóveis parecidos: R$ 3.300");
  assert.equal(ROTULO_USAR_SUGESTAO, "Usar a sugestão");
  assert.doesNotMatch(TEXTO_SEM_PARECIDOS, /\d|R\$/, "a linha honesta não traz número nenhum");
});

test("T2 a conta do W-3 não muda: regiaoDosComparaveis devolve o MESMO número que sugestaoDaRegiao", () => {
  assert.equal(MIN_COMPARAVEIS, 3);
  for (const [b, c] of [
    [[2800, 2900, 3100], [1, 2, 3, 4]],
    [[2800], [2500, 2600, 2700, 2800]],
    [[3000, 3300, 3600], [3000, 3300, 3600]],
  ] as const) {
    assert.deepEqual(regiaoDosComparaveis(b, c), sugestaoDaRegiao(b, c));
  }
});

test("T3 com menos de 3 parecidos (no bairro e na cidade), a leitura diz POUCOS — sem número", () => {
  assert.deepEqual(regiaoDosComparaveis([], []), { valor: null, n: 0 });
  assert.deepEqual(regiaoDosComparaveis([2900], [2900, 3100]), { valor: null, n: 2 });
});

test("T4 a chave da região: cidade E quartos postos", () => {
  assert.equal(chaveDaRegiao("Uberlândia", "2"), true);
  assert.equal(chaveDaRegiao("Uberlândia", "0"), true, "studio (0 quartos) é uma chave posta");
  assert.equal(chaveDaRegiao("  Uberlândia ", " 2 "), true);
  assert.equal(chaveDaRegiao("", "2"), false, "sem cidade");
  assert.equal(chaveDaRegiao("   ", "2"), false, "cidade em branco");
  assert.equal(chaveDaRegiao("Uberlândia", ""), false, "sem quartos");
  assert.equal(chaveDaRegiao("Uberlândia", "  "), false, "quartos em branco");
  assert.equal(chaveDaRegiao("Uberlândia", "dois"), false, "quartos sem número");
});

test("T5 os três estados do Passo 8", () => {
  const tres = regiaoDosComparaveis([3000, 3300, 3600], [3000, 3300, 3600]);
  const dois = regiaoDosComparaveis([], [2900, 3100]);
  // chave posta e ≥3 → o número
  assert.deepEqual(estadoSugestaoPreco({ antiga: null, regiao: tres, chavePosta: true }), { tipo: "numero", valor: 3300 });
  // chave posta e <3 → a linha honesta
  assert.deepEqual(estadoSugestaoPreco({ antiga: null, regiao: dois, chavePosta: true }), { tipo: "poucos" });
  // sem chave → nada, mesmo com uma leitura de "poucos" (a de quartos 0 por omissão, por exemplo)
  assert.deepEqual(estadoSugestaoPreco({ antiga: null, regiao: dois, chavePosta: false }), { tipo: "nada" });
  // a leitura ainda não chegou, ou falhou → nada (nunca afirmar "poucos" sem a leitura)
  assert.deepEqual(estadoSugestaoPreco({ antiga: null, regiao: null, chavePosta: true }), { tipo: "nada" });
  // a sugestão de um rascunho antigo (E1322) vale primeiro, com ou sem chave
  assert.deepEqual(estadoSugestaoPreco({ antiga: 2900, regiao: dois, chavePosta: true }), { tipo: "numero", valor: 2900 });
  assert.deepEqual(estadoSugestaoPreco({ antiga: 2900, regiao: null, chavePosta: false }), { tipo: "numero", valor: 2900 });
  // um valor antigo zero ou inválido não é sugestão
  assert.deepEqual(estadoSugestaoPreco({ antiga: 0, regiao: dois, chavePosta: true }), { tipo: "poucos" });
});

test("T6 a leitura do servidor: falha da consulta → null (silêncio); a resposta vem de regiaoDosComparaveis", () => {
  const acoes = ler("src/lib/data/cadastro-actions.ts");
  const corpo = acoes.slice(acoes.indexOf("export async function precoDaRegiao"));
  const fim = corpo.indexOf("\n}\n");
  const fn = corpo.slice(0, fim);
  assert.match(fn, /const \{ data, error \} = await supabase/);
  assert.match(fn, /if \(error\) return null;/);
  assert.match(fn, /return regiaoDosComparaveis\(doBairro, daCidade\);/);
  // a consulta é a mesma do W-3
  assert.match(fn, /\.eq\("status", "active"\)\s*\.ilike\("city", cidade\)\s*\.eq\("bedrooms", quartos\)\s*\.gt\("monthly_price", 0\)/);
});

test("T7 a página decide o estado pela fonte única e passa-o ao Passo 8", () => {
  const pagina = ler(`${NOVO}/page.tsx`);
  assert.match(
    pagina,
    /estadoSugestaoPreco\(\{ antiga: precoSugestaoAntiga, regiao: precoRegiao, chavePosta: chaveDaRegiao\(city, bedrooms\) \}\)/,
  );
  assert.match(pagina, /sugestaoPreco=\{estadoPreco\.tipo === "numero" \? estadoPreco\.valor : null\}/);
  assert.match(pagina, /semParecidos=\{estadoPreco\.tipo === "poucos"\}/);
  assert.doesNotMatch(pagina, /sugestaoPreco=\{precoSugestaoAntiga \?\? precoRegiao\?\.valor/, "sai a leitura solta");
  // nada nasce preenchido: a sugestão continua a não escrever o preço
  assert.doesNotMatch(pagina, /setMonthlyPrice\(String\(r\.valor\)\)/);
});

test("T8 o Passo 8 desenha a linha honesta sem botão, e o número com o botão", () => {
  const preco = ler(`${NOVO}/etapa-preco.tsx`);
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2330, Passo 8 no desenho v2): a linha honesta passou a ser o outro ramo da sugestão na
  // PrecoVista (`: p.semParecidos ? (...) : null`), não um `{p.semParecidos && (...)}` à parte; o que se mede é o mesmo.
  const linha = preco.match(/: p\.semParecidos \? \(([\s\S]*?)\) : null/);
  assert.ok(linha, "o Passo 8 tem o ramo da linha honesta");
  assert.match(linha![1], /data-testid="preco-sem-parecidos"/);
  assert.match(linha![1], /\{TEXTO_SEM_PARECIDOS\}/);
  assert.doesNotMatch(linha![1], /<button|onClick|usar-sugestao|sugestaoPreco|formatBRL/, "a linha honesta não tem botão nem número");
  // o ramo do número segue como no E1322
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2330): o testid passa pela LinhaSugestao (testid="preco-regiao" → data-testid).
  assert.match(preco, /\btestid="preco-regiao"/);
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2330): o botão é o da LinhaSugestao do v2 (aoUsar), com o mesmo "set".
  assert.match(preco, /aoUsar=\{\(\) => p\.setMonthlyPrice\(String\(p\.sugestaoPreco\)\)\}/);
  assert.match(preco, /semParecidos: boolean;/);
});

test("T9 (delta ORDEM-DUET-1973, V2) as duas sugestões com número ao mesmo tempo: a do rascunho antigo (E1322) vence a da região", () => {
  const tres = regiaoDosComparaveis([3000, 3300, 3600], [3000, 3300, 3600]);
  assert.equal(tres.valor, 3300, "a região dá número");
  // o rascunho antigo e a região, ambos com número, com e sem chave: vale o do rascunho
  assert.deepEqual(estadoSugestaoPreco({ antiga: 2900, regiao: tres, chavePosta: true }), { tipo: "numero", valor: 2900 });
  assert.deepEqual(estadoSugestaoPreco({ antiga: 3800, regiao: tres, chavePosta: true }), { tipo: "numero", valor: 3800 });
  assert.deepEqual(estadoSugestaoPreco({ antiga: 2900, regiao: tres, chavePosta: false }), { tipo: "numero", valor: 2900 });
  // o rascunho sem número válido deixa a região falar
  assert.deepEqual(estadoSugestaoPreco({ antiga: 0, regiao: tres, chavePosta: true }), { tipo: "numero", valor: 3300 });
  assert.deepEqual(estadoSugestaoPreco({ antiga: -1, regiao: tres, chavePosta: true }), { tipo: "numero", valor: 3300 });
});
