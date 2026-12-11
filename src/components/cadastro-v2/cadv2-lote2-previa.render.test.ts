/*
  Cadastro v2 — ronda de conformidade, Lote 2 (divergências #4, #5 e #8 do levantamento; decisões do Gerente, 11/12).
  A prévia ao vivo do assistente real (coluna da direita no computador; folha "Ver prévia" no telemóvel) com a pele do
  protótipo aprovado (components/cadastro-v2/previa-anuncio.tsx): sem o cabeçalho "Visualização do anúncio · Ao vivo"
  (#4), só borda em vez de sombra, p-4, título text-lg sem a letra de título, etiquetas em contorno (#5), e sem a linha
  "Resumo: …" do Passo 9 (#8). FICAM (decisão #6/#7): o "Ver no tamanho real", o "Faltam N itens · %" e o estado.
  As classes esperadas são lidas do próprio protótipo: se o protótipo mudar, a trava acompanha.
  Roda: node --test src/components/cadastro-v2/cadv2-lote2-previa.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createElement as h, type JSX } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { PreviaAnuncio } = await import("../../app/(dashboard)/dashboard/imoveis/novo/previa-anuncio.tsx");
const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const PROTOTIPO = ler("components/cadastro-v2/previa-anuncio.tsx");
const PAGINA = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");

/** A classe do elemento do protótipo que tem este pedaço de marcação (data-testid ou etiqueta). */
function classeDoPrototipo(marca: RegExp): string {
  const m = PROTOTIPO.match(marca);
  assert.ok(m, `o protótipo deixou de ter ${marca}`);
  return m[1];
}
const SECAO = classeDoPrototipo(/<section className="([^"]+)" aria-label="Prévia do anúncio"/);
const FOTO = classeDoPrototipo(/<div className="(relative aspect-\[4\/3\][^"]+)">/);
const TITULO = classeDoPrototipo(/<p className="([^"]+)" data-testid="v2-previa-titulo">/);
const PENDENTE = classeDoPrototipo(/titulo\.pendente \? <span className="([^"]+)">/);
const ETIQUETA = classeDoPrototipo(/<li key=\{c\} className="([^"]+)">/);

const BASE = {
  foto: null, titulo: "", tipo: "apartment", quartos: 2, areaM2: 62, mobiliado: true, pets: true,
  bairro: "Centro", cidade: "Uberlândia", uf: "MG", publicado: false,
  tamanhoReal: h("button", { "data-testid": "previa-tamanho-real" }, "Ver no tamanho real"),
  pronto: { total: 3, pct: 70 },
  resumo: "Resumo: Data de início não informada · Mínimo 30 dias",
};
const desenhar = (extra: Record<string, unknown> = {}) =>
  renderToStaticMarkup(h(PreviaAnuncio as unknown as (p: Record<string, unknown>) => JSX.Element, { ...BASE, ...extra }));

test("Lote 2 #4: sem o cabeçalho 'Visualização do anúncio · Ao vivo'; a foto abre o cartão", () => {
  const html = desenhar();
  assert.doesNotMatch(html, /Ao vivo/);
  assert.doesNotMatch(html, />\s*Visualização do anúncio/);
  assert.match(html, new RegExp(`^<section class="${SECAO.replace(/[[\]/]/g, "\\$&")}"[^>]*data-testid="previa-anuncio"><div class="${FOTO.replace(/[[\]/]/g, "\\$&")}">`));
});

test("Lote 2 #5: a pele do protótipo — só borda, p-4, título text-lg, pendente sem itálico, etiquetas em contorno", () => {
  const html = desenhar();
  assert.match(html, new RegExp(`<section class="${SECAO}"`));
  assert.doesNotMatch(html, /shadow-|p-6|font-title|italic|bg-sage-100 px-3/);
  assert.match(html, new RegExp(`<p class="${TITULO}" data-testid="previa-titulo"><span class="${PENDENTE}" data-testid="previa-titulo-pendente">`));
  const etiquetas = html.match(/<li class="([^"]+)">/g) ?? [];
  assert.equal(etiquetas.length, 3, "Apartamento, Mobiliado, Pet-friendly");
  for (const e of etiquetas) assert.equal(e, `<li class="${ETIQUETA}">`);
  // Com título escrito, o mesmo <p> do protótipo.
  assert.match(desenhar({ titulo: "Apartamento claro no Centro" }), new RegExp(`<p class="${TITULO}" data-testid="previa-titulo">Apartamento claro no Centro</p>`));
});

test("Lote 2 #8: a linha 'Resumo: …' saiu da prévia e a página já não a calcula", () => {
  assert.doesNotMatch(desenhar(), /previa-resumo|Resumo:/);
  assert.doesNotMatch(PAGINA, /resumoDisponibilidadePrevia|resumo=\{/);
});

test("Lote 2: FICAM (decisões #6 e #7) o 'Ver no tamanho real', o 'Faltam N itens · %' e o estado", () => {
  const html = desenhar();
  assert.match(html, /data-testid="previa-tamanho-real">Ver no tamanho real</);
  assert.match(html, /data-testid="previa-faltam">Faltam 3 itens para publicar</);
  assert.match(html, /data-testid="previa-pct">70%</);
  assert.match(html, /data-testid="previa-estado"/);
});

// Decisões do Gerente sobre as Dúvidas do #4537 (11/12).
test("Lote 2 (decisão 1): a função que montava o 'Resumo' foi apagada — código morto de uma linha removida não fica", () => {
  assert.doesNotMatch(ler("lib/anuncio/assistente-telas.ts"), /resumoDisponibilidadePrevia/);
});

test("Lote 2 (decisão 2): o nome acessível da prévia é o do protótipo — cartão e coluna lateral", () => {
  const nomeCartao = classeDoPrototipo(/<section className="[^"]+" aria-label="([^"]+)" data-testid="v2-previa">/);
  const nomeColuna = ler("components/cadastro-v2/moldura.tsx").match(/<aside className="hidden lg:block" aria-label="([^"]+)">/)?.[1];
  assert.equal(nomeCartao, "Prévia do anúncio");
  assert.equal(nomeColuna, "Prévia do anúncio ao vivo");
  assert.match(desenhar(), new RegExp(`^<section class="[^"]+" aria-label="${nomeCartao}" data-testid="previa-anuncio">`));
  assert.match(PAGINA, new RegExp(`<aside className="hidden lg:block" aria-label="${nomeColuna}" data-testid="novo-resumo">`));
  assert.doesNotMatch(PAGINA + ler("app/(dashboard)/dashboard/imoveis/novo/previa-anuncio.tsx"), /aria-label="Visualização do anúncio"/);
});

// Pista 3 (mordida ao #4537): o lugar da foto vazia também tem a pele do protótipo — o ícone passou de h-8 a h-6 neste
// lote e nada o prendia (a t2384 mede o cartão, não o ícone; um h-8 de volta passava pela suíte inteira).
test("Lote 2 #5: sem foto, o ícone do lugar da foto tem o tamanho do protótipo", () => {
  const icone = classeDoPrototipo(/<ImageIcon className="([^"]+)" aria-hidden \/>A foto principal aparece aqui/);
  const real = ler("app/(dashboard)/dashboard/imoveis/novo/previa-anuncio.tsx").match(/<ImageIcon className="([^"]+)" aria-hidden \/>A foto principal aparece aqui/)?.[1];
  assert.equal(real, icone, "o ícone do lugar da foto = o do protótipo");
  const html = desenhar();
  assert.match(html, /data-testid="previa-sem-foto"><svg[^>]*class="[^"]*\bh-6 w-6\b/);
});
