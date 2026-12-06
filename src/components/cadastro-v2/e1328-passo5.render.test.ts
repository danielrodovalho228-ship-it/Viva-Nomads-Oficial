/*
  E1328 (Cadastro v2, etapa D, Passo 5) — prova de RENDERIZAÇÃO das vistas do Passo 5 e do cabeçalho do passo, as peças
  que o protótipo e o assistente real partilham (os .tsx reais; só as bordas são dublês, render-harness/loader.mjs).
  Prende o que sai na tela: "Comodidades · N de 3" por cima da pergunta; 5.1 um cartão por quarto, as camas com o
  contador e "Adicionar outra cama", o erro só no quarto sem cama; 5.2 os 12 itens com a frase do coordenador e as
  marcas; 5.3 as categorias fechadas com "N escolhido(s)". E o clique: cada controlo chama o seu handler com o que deve.
  Roda: node --test src/components/cadastro-v2/e1328-passo5.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { CabecalhoPasso } = await import("./cabecalho-passo.tsx");
const { QuartosECamasVista, PadraoMinimoVista, ExtrasVista } = await import("./etapa-comodidades.tsx");
const { ITENS_CONFORTO } = await import("../../config/conforto-minimo.ts");
const { AMENITY_GROUPS } = await import("../../lib/amenities.ts");

const nada = () => {};
const conta = (html: string, s: string) => html.split(s).length - 1;

/** Percorre a árvore devolvida pelo componente (sem renderizar), para achar os handlers. */
function achar(no: ReactNode, pred: (e: ReactElement<Record<string, unknown>>) => boolean): ReactElement<Record<string, unknown>>[] {
  if (!no || typeof no !== "object") return [];
  if (Array.isArray(no)) return no.flatMap((x) => achar(x, pred));
  const e = no as ReactElement<Record<string, unknown>>;
  return [...(pred(e) ? [e] : []), ...achar(e.props?.children as ReactNode, pred)];
}

test("cabeçalho: o sobretítulo verde por cima da pergunta (h1), as classes do protótipo e o testid pedido", () => {
  const html = renderToStaticMarkup(h(CabecalhoPasso, { subtitulo: "Comodidades · 2 de 3", pergunta: "O que o imóvel oferece?", testidPergunta: "passo-titulo" }));
  assert.equal(
    html,
    '<p class="text-sm font-semibold text-forest" data-testid="v2-sobretitulo">Comodidades · 2 de 3</p><h1 class="mt-1 text-2xl font-semibold text-ink" data-testid="passo-titulo">O que o imóvel oferece?</h1>',
  );
  const sem = renderToStaticMarkup(h(CabecalhoPasso, { pergunta: "Regras da casa", ajuda: "Uma linha." }));
  assert.equal(sem, '<h1 class="mt-1 text-2xl font-semibold text-ink" data-testid="v2-pergunta">Regras da casa</h1><p class="mt-2 text-sm text-muted">Uma linha.</p>');
});

test("5.1: um cartão por quarto, as camas com o contador, 'Adicionar outra cama' em cada um; o erro só no quarto vazio", () => {
  const quartos = [[{ tipo: "casal" as const, qtd: 1 }], []];
  const html = renderToStaticMarkup(h(QuartosECamasVista, { quartos, erro: null, aoMudar: nada, aoAdicionar: nada }));
  assert.equal(conta(html, 'data-testid="v2-quarto-'), 2);
  assert.match(html, /<li class="rounded-lg border bg-white p-4 border-line" data-testid="v2-quarto-1"><p class="text-base font-semibold text-ink">Quarto 1<\/p>/);
  assert.match(html, /data-testid="v2-contador-q1-cama-0"[\s\S]*?Cama de casal[\s\S]*?>1<\/span>/);
  assert.equal(conta(html, "Adicionar outra cama"), 2);
  assert.equal(conta(html, 'data-testid="v2-contador-q2-'), 0, "o quarto 2 sem camas não tem contador");
  assert.doesNotMatch(html, /role="alert"/);
  const comErro = renderToStaticMarkup(h(QuartosECamasVista, { quartos, erro: "Cada quarto precisa de pelo menos uma cama.", aoMudar: nada, aoAdicionar: nada }));
  assert.equal(conta(comErro, "Cada quarto precisa de pelo menos uma cama."), 1, "só no quarto vazio");
  assert.match(comErro, /<li class="rounded-lg border bg-white p-4 border-red-700" data-testid="v2-quarto-2">/);
  assert.match(comErro, /<li class="rounded-lg border bg-white p-4 border-line" data-testid="v2-quarto-1">/);
});

test("5.1: o clique — 'Adicionar outra cama' diz o quarto; o contador diz o quarto, a cama e o número novo", () => {
  const chamadas: unknown[][] = [];
  const arvore = QuartosECamasVista({
    quartos: [[], [{ tipo: "solteiro", qtd: 2 }]],
    erro: null,
    aoMudar: (...a: unknown[]) => chamadas.push(["mudar", ...a]),
    aoAdicionar: (...a: unknown[]) => chamadas.push(["adicionar", ...a]),
  });
  const adicionar = achar(arvore, (e) => typeof e.props?.["data-testid"] === "string" && (e.props["data-testid"] as string).startsWith("v2-adicionar-cama-"));
  assert.equal(adicionar.length, 2);
  (adicionar[1].props.onClick as () => void)();
  const contador = achar(arvore, (e) => typeof e.props?.aoMudar === "function" && e.props?.id === "q2-cama-0");
  (contador[0].props.aoMudar as (n: number) => void)(3);
  assert.deepEqual(chamadas, [["adicionar", 1], ["mudar", 1, 0, 3]]);
});

test("5.2: a frase do coordenador e os 12 itens (rótulo e critério); marcados só os do conjunto; o clique diz a chave", () => {
  const marcados = new Set(["cama_colchao", "agua_quente"]);
  const html = renderToStaticMarkup(h(PadraoMinimoVista, { marcados, erro: null, aoAlternar: nada }));
  assert.match(html, /^<div><p class="text-sm text-ink">Estes itens são exigidos para publicar\.<\/p>/);
  assert.equal(conta(html, 'type="checkbox"'), ITENS_CONFORTO.length);
  assert.equal(ITENS_CONFORTO.length, 12);
  for (const i of ITENS_CONFORTO) {
    const bloco = html.slice(html.indexOf(`data-testid="v2-padrao-${i.chave}"`));
    const input = bloco.slice(0, bloco.indexOf("/>"));
    assert.equal(/ checked=""/.test(input), marcados.has(i.chave), `${i.chave}: marcado só se estiver no conjunto`);
    assert.ok(bloco.includes(i.rotulo) && bloco.includes(i.criterio), `${i.chave}: rótulo e critério`);
  }
  const chaves: string[] = [];
  const arvore = PadraoMinimoVista({ marcados, erro: "Falhou.", aoAlternar: (k: string) => chaves.push(k) });
  const caixas = achar(arvore, (e) => e.type === "input");
  (caixas[3].props.onChange as () => void)();
  assert.deepEqual(chaves, [ITENS_CONFORTO[3].chave]);
  assert.match(renderToStaticMarkup(arvore as ReactElement), /role="alert"[^>]*>Falhou\.<\/p>/);
});

test("5.3: a ajuda, as categorias fechadas (sem open), 'N escolhido(s)' na categoria, o clique diz a chave", () => {
  const escolhidos = new Set(["mesa_trabalho"]);
  const html = renderToStaticMarkup(h(ExtrasVista, { grupos: AMENITY_GROUPS, escolhidos, erro: null, aoAlternar: nada }));
  assert.match(html, /^<div><p class="text-sm text-muted">Opcionais\. Abra só as categorias que valem para o imóvel\.<\/p>/);
  assert.equal(conta(html, "<details"), AMENITY_GROUPS.length);
  assert.doesNotMatch(html, /<details[^>]* open/);
  assert.match(html, /Trabalho<span class="ml-2 text-sm font-normal text-muted">1 escolhido<\/span>/);
  assert.equal(conta(html, "escolhido"), 1, "só a categoria com escolha diz");
  const dois = renderToStaticMarkup(h(ExtrasVista, { grupos: AMENITY_GROUPS, escolhidos: new Set(["mesa_trabalho", "home_office"]), erro: null, aoAlternar: nada }));
  assert.match(dois, /Trabalho<span class="ml-2 text-sm font-normal text-muted">2 escolhidos<\/span>/);
  const chaves: string[] = [];
  const arvore = ExtrasVista({ grupos: AMENITY_GROUPS, escolhidos, erro: null, aoAlternar: (k: string) => chaves.push(k) });
  const caixa = achar(arvore, (e) => e.type === "input")[2];
  (caixa.props.onChange as () => void)();
  assert.deepEqual(chaves, [AMENITY_GROUPS[0].items[2].key]);
});
