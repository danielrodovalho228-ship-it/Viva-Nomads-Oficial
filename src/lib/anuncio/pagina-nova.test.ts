/*
  Página nova do anúncio (mockup pagina-anuncio-ube003-completa-*-17-12, ramo mockups 61b432542; ordem do coordenador, 17/12).
  Travas da fatia 1: a sinalização (desligada por padrão; a página de hoje fica), as regras decididas que ganham ao mockup
  (média só a partir de 5, A20, A21, REGRA_CAUCAO, Vistoria de entrada/saída) e a cache do anúncio (a versão sem login vai
  para cache; o pessoal carrega no navegador; nunca entra em cache um HTML com sessão).
  Roda: node --test src/lib/anuncio/pagina-nova.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import {
  AMBIENTE_ANUNCIO_NOVO,
  FRASE_VISTORIAS,
  MINIMO_AVALIACOES_PARA_MEDIA,
  paginaNovaLigada,
  textoNotaPublica,
} from "./pagina-nova.ts";

const RAIZ = join(import.meta.dirname, "..", "..", "..");
const ler = (rel: string) => fonteSemComentarios(readFileSync(join(RAIZ, rel), "utf8"));
const ROTA = "src/app/(public)/imoveis/[id]";
const PASTA_NOVA = "src/components/anuncio-novo";
const arquivosNovos = () => readdirSync(join(RAIZ, PASTA_NOVA)).filter((f) => f.endsWith(".tsx")).map((f) => `${PASTA_NOVA}/${f}`);

test("sinalização: só 'on' liga; sem a variável fica a página de hoje", () => {
  assert.equal(AMBIENTE_ANUNCIO_NOVO, "ANUNCIO_NOVO_ATIVO");
  for (const v of [undefined, "", "off", "ON", "1", "true", " on"]) assert.equal(paginaNovaLigada(v), false, String(v));
  assert.equal(paginaNovaLigada("on"), true);
});

test("a rota escolhe pela sinalização e mantém a página de hoje no outro ramo", () => {
  const page = ler(`${ROTA}/page.tsx`);
  assert.match(page, /paginaNovaLigada\(process\.env\.ANUNCIO_NOVO_ATIVO\)\s*\?\s*\(?\s*<AnuncioNovo\b/);
  assert.match(page, /:\s*\(?\s*<PropertyDetail\b/);
});

test("média das avaliações só a partir de 5; abaixo, só a contagem", () => {
  assert.equal(MINIMO_AVALIACOES_PARA_MEDIA, 5);
  const real = (notas: number[]) => ({ id: "00000000-0000-4000-8000-000000000001", rating: 0, reviews: notas.map((rating) => ({ rating })) as never });
  assert.equal(textoNotaPublica(real([])), null);
  assert.equal(textoNotaPublica(real([5, 4])), "2 avaliações do imóvel");
  assert.equal(textoNotaPublica(real([5])), "1 avaliação do imóvel");
  assert.equal(textoNotaPublica(real([5, 4, 5, 4, 5, 4, 5, 4, 5, 4].slice(0, 4))), "4 avaliações do imóvel");
  assert.equal(textoNotaPublica(real([5, 4, 5, 4, 5])), "4,6 · 5 avaliações do imóvel");
});

test("Vistoria de entrada e Vistoria de saída na frase das regras, uma vez cada", () => {
  assert.equal(FRASE_VISTORIAS.split("Vistoria de entrada").length, 2);
  assert.equal(FRASE_VISTORIAS.split("Vistoria de saída").length, 2);
  assert.doesNotMatch(FRASE_VISTORIAS, /faz-se/, "PT-BR");
});

test("as regras decididas vêm das constantes, não do texto do mockup", () => {
  const fonte = arquivosNovos().map(ler).join("\n");
  assert.match(fonte, /\{TEXTO_ENDERECO_EXATO\}/, "A21");
  assert.match(fonte, /<CaixaDoTotal\b/, "A20 pela caixa do total (valorETotalDoAnuncio)");
  assert.match(fonte, /\{REGRA_CAUCAO\}/, "caução pela regra");
  assert.match(fonte, /\{FRASE_VISTORIAS\}/);
  assert.match(fonte, /textoNotaPublica\(/, "média só a partir de 5");
  assert.doesNotMatch(fonte, /O endereço exato só aparece|Total da estadia, com as limpezas|Valor por 1 mês|50% do aluguel/, "nada copiado do mockup");
  assert.doesNotMatch(fonte, /notaDoImovel\(|NotaDoImovelTopo/, "a nota sem o mínimo não entra");
});

test("cache: a rota nunca lê a sessão no servidor", () => {
  const servidor = [`${ROTA}/page.tsx`, `${ROTA}/layout.tsx`, ...arquivosNovos().filter((f) => !/^\s*["']use client["']/.test(readFileSync(join(RAIZ, f), "utf8")))];
  assert.ok(servidor.some((f) => f.endsWith("anuncio-novo.tsx")), "a página nova é de servidor");
  for (const f of servidor) {
    const s = ler(f);
    assert.doesNotMatch(s, /from ["']next\/headers["']|\bcookies\(|\bheaders\(|draftMode\(/, `${f}: nada de cookies/headers`);
    assert.doesNotMatch(s, /from ["']@\/lib\/supabase\/server["']|useAuthStore|getMeusDados|minhasVisitasNoImovel/, `${f}: nada de sessão`);
    assert.doesNotMatch(s, /\bsearchParams\b/, `${f}: a URL com parâmetros não parte a cache`);
  }
  const page = ler(`${ROTA}/page.tsx`);
  assert.match(page, /export const revalidate = \d+;/);
  assert.doesNotMatch(page, /export const dynamic\s*=\s*["']force-dynamic["']|unstable_noStore|connection\(/);
});

test("cache: o pessoal (favorito, candidatura, endereço exato) só no navegador", () => {
  const nova = ler(`${PASTA_NOVA}/anuncio-novo.tsx`);
  const pessoal = readFileSync(join(RAIZ, PASTA_NOVA, "pessoal.tsx"), "utf8");
  assert.match(pessoal, /^\s*["']use client["']/);
  for (const peca of ["FavoritoDoAnuncio", "CandidaturaDoAnuncio", "EnderecoExatoDoAnuncio"]) {
    assert.match(pessoal, new RegExp(`export function ${peca}\\b`));
    assert.match(nova, new RegExp(`<${peca}\\b`), `${peca} entra pela peça do navegador`);
  }
  assert.doesNotMatch(nova, /<FavoriteButton\b/, "o favorito não se monta no HTML de servidor");
});
