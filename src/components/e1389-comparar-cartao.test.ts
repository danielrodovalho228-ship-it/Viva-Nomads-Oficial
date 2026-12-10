/*
  E1389 (achado do Daniel no uso real, 10/12): o cartão novo da busca (E1358) perdeu o controlo "Comparar" — regressão do
  redesenho. Volta o comportamento provado do E529 (fechado com prova em 07/11), em TODAS as superfícies do cartão novo:
   • cada cartão tem a pílula "Comparar" SOBRE a foto, canto inferior esquerdo (decisão do Gerente, 10/12) — fora do link;
   • a seleção é uma só no aparelho (a mesma da entrada "Adicionar à comparação" da página do anúncio), até 3;
   • a faixa "Comparar (N)" fica ACIMA da lista desde a 1.ª marca ("Marque mais 1" até haver 2), faixa normal da página
     (nunca flutuante — família E455/E529), uma por superfície; "Limpar" desmarca tudo; o destino é o /comparar.
  Roda: node --test src/components/e1389-comparar-cartao.test.ts
*/
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SAMPLE_PROPERTIES } from "../lib/properties.ts";
import { fonteSemComentarios } from "../lib/fonte-sem-comentarios.ts";

register("./e1358-harness/loader.mjs", import.meta.url);

const { PropertyCard } = await import("./property-card.tsx");
const sel = await import("./busca/selecao-comparar.ts");
const { CHAVE_COMPARAR } = await import("./property/comparar-no-anuncio.tsx");
const { AVISO_LIMITE } = await import("../lib/busca/comparar.ts");

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const BASE = SAMPLE_PROPERTIES.find((p) => p.id === "ube-001")!;
const cartao = () => renderToStaticMarkup(h(PropertyCard, { property: BASE }));

/** Um aparelho de mentira: localStorage + eventos, o bastante para a seleção partilhada. */
function aparelho() {
  const dados = new Map<string, string>();
  const eventos: string[] = [];
  (globalThis as unknown as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => dados.get(k) ?? null,
      setItem: (k: string, v: string) => void dados.set(k, String(v)),
    },
    dispatchEvent: (e: Event) => (eventos.push(e.type), true),
    addEventListener() {},
    removeEventListener() {},
  };
  return { dados, eventos };
}

test("C1: a pílula 'Comparar' fica SOBRE a foto, canto inferior esquerdo, fora do link — nenhuma linha a mais no corpo", () => {
  // Decisão do Gerente (10/12; mockups aprovados pelo Daniel às 09:29, 09:45 e 09:52): sobre a foto o nível, o coração e
  // a pílula Comparar (excepção nomeada E1389 à regra do E1358).
  const html = cartao();
  const area = html.match(/<div class="([^"]*)" data-testid="cartao-comparar-area"><div class="relative w-full pb-\[75%\]"><button type="button" aria-pressed="false" class="([^"]*)" data-testid="marcar-comparar"><span class="([^"]*)" data-testid="pilula-comparar">Comparar<\/span><\/button><\/div><\/div><\/div>$/);
  assert.ok(area, "camada da foto > botão > pílula 'Comparar', a fechar o cartão");
  // A camada tem o tamanho e o sítio da foto (p-3 do cartão + 4:3); o botão, no canto inferior esquerdo.
  for (const c of ["pointer-events-none", "absolute", "inset-x-3", "top-3"]) assert.ok(area[1].split(" ").includes(c), c);
  assert.doesNotMatch(area[1], /aspect-/, "sem aspect-ratio (a varredura leria foto vazia); a altura 4:3 vem do pb-[75%]");
  for (const c of ["pointer-events-auto", "absolute", "bottom-0", "left-0", "min-h-11"]) assert.ok(area[2].split(" ").includes(c), c);
  assert.doesNotMatch(area[2] + area[3], /\b(hidden|sr-only|invisible|opacity-0|top-0|right-0)\b/);
  // Desmarcada: branca translúcida.
  for (const c of ["rounded-full", "bg-white/90", "text-ink", "text-xs"]) assert.ok(area[3].split(" ").includes(c), c);
  // Fora do <a> do anúncio e fora do corpo de texto (o cartão enxuto não ganha linha).
  const iPilula = html.indexOf('data-testid="marcar-comparar"');
  assert.ok(iPilula > html.lastIndexOf("</a>"), "fora do link");
  assert.ok(iPilula > html.indexOf('data-testid="favorito"'), "depois do coração, noutra camada");
  assert.equal(html.split('data-testid="marcar-comparar"').length, 2, "uma pílula por cartão");
  assert.equal(html.slice(html.indexOf('data-testid="cartao-texto"'), html.lastIndexOf("</a>")).includes("Comparar"), false, "nada no corpo");
});

test("C2: marcada = cheia na cor da Viva, com visto, 'A comparar'; a pílula liga/desliga ESTE anúncio", () => {
  // Asserção alterada (E1389, 10/12 — veredito da Pista 3): a camada da foto é um @container; num cartão estreito (abaixo de
  // 18rem) a pílula fica compacta e, marcada, mostra só o visto ("A comparar" para o leitor de ecrã), para nunca chegar ao
  // centro do cartão; a partir de 18rem, "A comparar" à vista.
  assert.match(ler("components/property-card.tsx"), /<div className="pointer-events-none absolute inset-x-3 top-3 z-10 @container" data-testid="cartao-comparar-area">\s*<div className="relative w-full pb-\[75%\]">\s*<PilulaCompararFoto propertyId=\{property\.id\} \/>\s*<\/div>\s*<\/div>\s*<\/div>\s*\);\s*\}\s*$/);
  const fonte = ler("components/busca/pilula-comparar-foto.tsx");
  assert.match(fonte, /const comparar = useSelecaoComparar\(\);\s*const marcado = comparar\.ids\.includes\(propertyId\);/);
  assert.match(fonte, /aria-pressed=\{marcado\}\s*onClick=\{\(\) => comparar\.alternar\(propertyId\)\}/);
  assert.match(fonte, /marcado \? "border-forest bg-forest text-white" : "border-white\/70 bg-white\/90 text-ink"/);
  assert.match(fonte, /\{marcado && <Check className="h-3\.5 w-3\.5 shrink-0" aria-hidden \/>\}\s*\{marcado \? <span className="sr-only @2xs:not-sr-only">A comparar<\/span> : "Comparar"\}/);
  assert.match(fonte, /"inline-flex items-center gap-1 rounded-full border px-2 py-1 text-xs font-semibold leading-4 @2xs:px-3"/, "compacta abaixo de 18rem");
  assert.match(fonte, /absolute bottom-0 left-0 flex min-h-11 min-w-11 items-center pl-2 /, "sem folga à direita do alvo");
});

test("C3: seleção partilhada — marcar, desmarcar, limite de 3 com aviso, Limpar; a mesma chave do anúncio", () => {
  const { dados, eventos } = aparelho();
  assert.equal(sel.CHAVE_SELECAO_COMPARAR, CHAVE_COMPARAR, "uma seleção só: cartão e página do anúncio");
  // A chave é a do E1358 (seleções já guardadas nos aparelhos continuam), e o anúncio não tem armazenamento próprio.
  assert.equal(CHAVE_COMPARAR, "vivanomads-comparar");
  const anuncio = ler("components/property/comparar-no-anuncio.tsx");
  assert.match(anuncio, /from "@\/components\/busca\/selecao-comparar"/);
  assert.doesNotMatch(anuncio, /localStorage|"vivanomads-comparar"/);
  sel.alternarComparar("ube-001");
  sel.alternarComparar("ube-002");
  assert.equal(dados.get(CHAVE_COMPARAR), "ube-001,ube-002");
  assert.deepEqual(sel.lerSelecaoComparar(), ["ube-001", "ube-002"]);
  sel.alternarComparar("ube-001");
  assert.deepEqual(sel.lerSelecaoComparar(), ["ube-002"], "desmarcar tira só esse");
  sel.alternarComparar("ube-001");
  sel.alternarComparar("ube-003");
  assert.equal(sel.lerAvisoComparar(), null);
  sel.alternarComparar("ube-004");
  assert.deepEqual(sel.lerSelecaoComparar(), ["ube-002", "ube-001", "ube-003"], "o 4.º não entra");
  assert.equal(sel.lerAvisoComparar(), AVISO_LIMITE);
  sel.limparComparar();
  assert.deepEqual(sel.lerSelecaoComparar(), [], "Limpar desmarca tudo");
  assert.equal(sel.lerAvisoComparar(), null, "Limpar tira o aviso");
  assert.ok(eventos.length >= 7, "cada mudança avisa os cartões e a faixa");
});

test("C4: a faixa da página é a BarraComparar do E529, ligada à seleção, com Limpar → limparComparar", () => {
  const fonte = ler("components/busca/barra-comparar.tsx");
  assert.match(fonte, /export function BarraCompararDaPagina\(\) \{/);
  const daPagina = fonte.slice(fonte.indexOf("export function BarraCompararDaPagina"));
  assert.match(daPagina, /const comparar = useSelecaoComparar\(\);/);
  assert.match(daPagina, /<BarraComparar ids=\{comparar\.ids\} aviso=\{comparar\.aviso\} onLimpar=\{comparar\.limpar\} \/>/);
  // Desde a 1.ª marca (E529 por inteiro, decisão do Gerente de 10/12): com 1, "Marque mais 1" e o Comparar desligado.
  assert.match(fonte, /if \(ids\.length === 0\) return null;\s*const pronto = ids\.length >= MIN_COMPARAR;/);
  assert.match(fonte, /<p role="status" className="text-sm text-muted">Marque mais 1 para comparar<\/p>/);
  // O destino continua o /comparar do E529/E532.
  assert.match(fonte, /href=\{hrefComparar\(ids\)\}/);
  assert.match(fonte, /router\.push\(hrefComparar\(ids, window\.location\.search\)\)/);
  assert.match(fonte, /onClick=\{onLimpar\}[^>]*data-testid="comparar-limpar"/);
});

const SUPERFICIES = [
  "app/(public)/buscar/search-client.tsx",
  "app/(public)/page.tsx",
  "app/(public)/cidades/[cidade]/page.tsx",
  "app/(public)/cidades/[cidade]/[polo]/page.tsx",
  "app/(public)/imoveis-perto-de/[slug]/page.tsx",
  "app/(public)/proprietario/[id]/page.tsx",
  "app/(public)/proprietario/[id]/perfil-exemplo.tsx",
  "app/(dashboard)/dashboard/visao-geral-client.tsx",
  "app/(dashboard)/dashboard/favoritos/page.tsx",
  "components/favoritos-lista.tsx",
  "components/nao-encontrada/destaques-da-404.tsx",
  "components/cidades/bairro-pagina.tsx",
];

test("C5: em TODAS as superfícies do cartão novo, a faixa 'Comparar (N)' vem antes (acima) da lista", () => {
  const todas = new Set<string>();
  const varrer = (dir: string) => {
    for (const e of readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true })) {
      const caminho = `${dir}/${e.name}`;
      if (e.isDirectory()) varrer(caminho);
      else if (/\.tsx$/.test(e.name) && !/\.test\./.test(e.name) && /<PropertyCard\b/.test(ler(caminho))) todas.add(caminho.slice(2));
    }
  };
  varrer(".");
  // Decisão do Gerente (10/12): uma faixa por superfície. Os "Imóveis parecidos" vivem na página do anúncio, que já tem a
  // entrada própria (CompararNoAnuncio), alimentada pela mesma seleção — sem segunda faixa.
  assert.deepEqual([...todas].sort(), [...SUPERFICIES, "components/property/imoveis-parecidos.tsx"].sort(), "a lista das superfícies está completa");
  assert.doesNotMatch(ler("components/property/imoveis-parecidos.tsx"), /BarraComparar/);
  assert.match(ler("app/(public)/imoveis/[id]/property-detail.tsx"), /<CompararNoAnuncio\b/);
  for (const s of SUPERFICIES) {
    const f = ler(s);
    const barra = f.indexOf("<BarraCompararDaPagina />");
    assert.ok(barra >= 0, `${s}: tem a faixa`);
    assert.equal(f.split("<BarraCompararDaPagina />").length, 2, `${s}: uma faixa só`);
    assert.ok(barra < f.indexOf("<PropertyCard"), `${s}: a faixa antes dos cartões`);
  }
  const busca = ler("app/(public)/buscar/search-client.tsx");
  assert.ok(busca.indexOf("<BarraCompararDaPagina />") < busca.indexOf('data-testid="grade-resultados"'), "na busca, acima da grade");
});
